import uuid
import json
import asyncio
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from fastapi.responses import StreamingResponse
from app.models.pedido import PedidoCreateSchema, PedidoUpdateStatusSchema
from app.core.database import supabase_db
from app.core.whatsapp import montar_disparo, enviar_whatsapp_business
from app.core.security import get_current_loja_id
from app.api.horarios import verificar_loja_aberta

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/pedidos", tags=["Checkout e Pedidos"])

# ── In-process pub/sub for real-time SSE broadcast ─────────────────────────
# Maps loja_id → list of asyncio.Queue (one per active SSE consumer).
# Works for single-process deployments; for multi-worker add Redis pub/sub.
_loja_queues: dict[str, list] = {}


def _broadcast(loja_id: str, evento: dict) -> None:
    """Push evento to every SSE connection open for this loja_id."""
    for q in list(_loja_queues.get(loja_id, [])):
        try:
            q.put_nowait(evento)
        except Exception:
            pass


# Full SELECT used by both SSE and broadcast (includes joins)
_KANBAN_FULL = """
    id,
    codigo_curto,
    status,
    status_pagamento,
    total,
    taxa_entrega,
    custo_total,
    criado_em,
    tipo_entrega,
    metodo_pagamento,
    endereco_entrega,
    entregador_id,
    agendamento_data,
    agendamento_slot,
    entregadores (id, nome, telefone, taxa_por_entrega),
    clientes (nome, whatsapp),
    itens_pedido (quantidade, observacoes, preco_unitario, produtos (nome))
"""


# ══════════════════════════════════════════════════════════════════
# ERP: gatilho de venda — chamado quando pedido vai para PREPARANDO
# ══════════════════════════════════════════════════════════════════

def _registrar_venda_erp(pedido: dict) -> None:
    """
    Best-effort: registra RECEITA em transacoes_financeiras e deduz
    estoque em insumos via fichas_tecnicas.
    Erros são logados mas NÃO propagados (não quebra o fluxo do pedido).
    """
    pedido_id = pedido.get("id")
    loja_id   = pedido.get("loja_id")
    try:
        # Idempotência: só registra se ainda não existe para este pedido
        check = supabase_db.table("transacoes_financeiras") \
            .select("id") \
            .eq("pedido_id", pedido_id) \
            .execute()
        if check.data:
            return  # já registrado

        # 1. Registrar receita
        supabase_db.table("transacoes_financeiras").insert({
            "loja_id":          loja_id,
            "tipo":             "RECEITA",
            "descricao":        f"Venda {pedido.get('codigo_curto', '#?')}",
            "valor":            float(pedido.get("total") or 0),
            "categoria":        "Vendas",
            "metodo_pagamento": pedido.get("metodo_pagamento"),
            "status":           "PAGO",
            "pedido_id":        pedido_id,
        }).execute()

        # 2. Deduzir estoque via fichas técnicas
        itens_res = supabase_db.table("itens_pedido") \
            .select("produto_id, quantidade") \
            .eq("pedido_id", pedido_id) \
            .execute()
        for item in (itens_res.data or []):
            fichas_res = supabase_db.table("fichas_tecnicas") \
                .select("insumo_id, quantidade_necessaria") \
                .eq("produto_id", item["produto_id"]) \
                .execute()
            for ficha in (fichas_res.data or []):
                consumo = float(ficha["quantidade_necessaria"]) * int(item["quantidade"])
                insumo_res = supabase_db.table("insumos") \
                    .select("quantidade_atual") \
                    .eq("id", ficha["insumo_id"]) \
                    .single() \
                    .execute()
                if insumo_res.data:
                    nova_qtd = max(0.0, float(insumo_res.data["quantidade_atual"]) - consumo)
                    supabase_db.table("insumos") \
                        .update({"quantidade_atual": nova_qtd}) \
                        .eq("id", ficha["insumo_id"]) \
                        .execute()
    except Exception:
        logger.warning("ERP best-effort falhou para pedido %s.", pedido_id, exc_info=True)

# ==========================================
# 1. ROTA DO LOJISTA: CRIAR PEDIDO
# ==========================================
@router.post("/")
def criar_pedido(
    pedido: PedidoCreateSchema,
    loja_id: str = Depends(get_current_loja_id),
):
    try:
        # Validar se a loja está aberta (flag + horário de funcionamento)
        loja_check = supabase_db.table("lojas").select("loja_aberta").eq("id", loja_id).single().execute()
        if loja_check.data and not loja_check.data.get("loja_aberta", True):
            raise HTTPException(status_code=400, detail="A loja está fechada no momento.")

        aberta, motivo = verificar_loja_aberta(loja_id)
        if not aberta:
            raise HTTPException(status_code=400, detail=motivo)

        cliente_data = {
            "loja_id": loja_id,
            "nome": pedido.cliente.nome,
            "whatsapp": pedido.cliente.whatsapp,
            "endereco": pedido.cliente.endereco,
            "ultimo_pedido_em": datetime.now(timezone.utc).isoformat(),
        }
        res_cliente = supabase_db.table("clientes").upsert(
            cliente_data, on_conflict="loja_id,whatsapp"
        ).execute()
        cliente_id = res_cliente.data[0]["id"]

        subtotal_real = 0.0
        custo_total = 0.0
        itens_para_inserir = []

        for item in pedido.itens:
            res_prod = supabase_db.table("produtos").select("preco_venda, preco_custo, preco_promocional, loja_id").eq("id", item.produto_id).single().execute()
            if not res_prod.data:
                raise HTTPException(status_code=404, detail="Produto não encontrado.")
            # Verify product belongs to this store
            if res_prod.data["loja_id"] != loja_id:
                raise HTTPException(status_code=403, detail="Produto não pertence a esta loja.")

            preco_base = float(res_prod.data["preco_venda"])
            preco_promo = res_prod.data.get("preco_promocional")
            preco_unitario = float(preco_promo) if preco_promo else preco_base
            custo_unitario = float(res_prod.data["preco_custo"] or 0)

            subtotal_real += (preco_unitario * item.quantidade)
            custo_total += (custo_unitario * item.quantidade)

            itens_para_inserir.append({
                "produto_id": item.produto_id,
                "quantidade": item.quantidade,
                "preco_unitario": preco_unitario,
                "custo_unitario": custo_unitario,
                "observacoes": item.observacoes,
            })

        if abs(subtotal_real - pedido.total_esperado_frontend) > 0.1:
            raise HTTPException(
                status_code=400,
                detail="Divergência de preço detectada. Recarregue e tente novamente.",
            )

        # Checar aceite automático da loja
        loja_res = supabase_db.table("lojas").select("aceite_automatico").eq("id", loja_id).single().execute()
        aceite_auto = (loja_res.data or {}).get("aceite_automatico", False)

        is_pix = pedido.metodo_pagamento == "PIX"
        # Pix: status fica PENDENTE até webhook aprovar. Não-Pix: se aceite_auto, já vai pra PREPARANDO.
        status_inicial = "PENDENTE"
        if not is_pix and aceite_auto:
            status_inicial = "PREPARANDO"

        codigo_curto = f"#{str(uuid.uuid4())[:4].upper()}"
        pedido_data = {
            "loja_id": loja_id,
            "cliente_id": cliente_id,
            "codigo_curto": codigo_curto,
            "status": status_inicial,
            "tipo_entrega": pedido.tipo_entrega,
            "metodo_pagamento": pedido.metodo_pagamento,
            "subtotal": subtotal_real,
            "taxa_entrega": 0.00,
            "total": subtotal_real,
            "custo_total": custo_total,
            "status_pagamento": "pendente" if is_pix else "aprovado",
        }
        res_pedido = supabase_db.table("pedidos").insert(pedido_data).execute()
        pedido_id = res_pedido.data[0]["id"]

        for item_db in itens_para_inserir:
            item_db["pedido_id"] = pedido_id
        supabase_db.table("itens_pedido").insert(itens_para_inserir).execute()

        return {
            "status": "sucesso",
            "mensagem": f"Pedido {codigo_curto} criado!",
            "pedido_id": pedido_id,
        }

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar pedido.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao processar pedido.")


# ==========================================
# 1b. ROTA PÚBLICA: MEUS PEDIDOS POR WHATSAPP
# ==========================================
@router.get("/por-whatsapp")
def buscar_pedidos_por_whatsapp(slug: str, whatsapp: str):
    """Rota pública — cliente consulta seus pedidos pelo WhatsApp + slug."""
    try:
        numero = (whatsapp
            .replace(" ", "").replace("-", "")
            .replace("(", "").replace(")", "")
            .replace("+", ""))
        if not numero.startswith("55"):
            numero = "55" + numero

        res_loja = supabase_db.table("lojas") \
            .select("id, nome, cor_primaria, logo_url, slug, endereco_completo") \
            .eq("slug", slug).single().execute()
        if not res_loja.data:
            raise HTTPException(status_code=404, detail="Loja não encontrada.")
        loja = res_loja.data

        res_cliente = supabase_db.table("clientes") \
            .select("id, nome, whatsapp") \
            .eq("loja_id", loja["id"]).eq("whatsapp", numero).execute()
        if not res_cliente.data:
            return {"pedidos": [], "loja": loja, "cliente": None}
        cliente = res_cliente.data[0]

        res_pedidos = supabase_db.table("pedidos") \
            .select("id, codigo_curto, status, total, taxa_entrega, tipo_entrega, metodo_pagamento, criado_em, itens_pedido(quantidade, produtos(nome))") \
            .eq("loja_id", loja["id"]) \
            .eq("cliente_id", cliente["id"]) \
            .order("criado_em", desc=True) \
            .execute()

        return {"pedidos": res_pedidos.data or [], "loja": loja, "cliente": cliente}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao buscar pedidos por whatsapp.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro interno.")


# ==========================================
# 2. SSE: STREAM DE PEDIDOS EM TEMPO REAL
# ==========================================
@router.get("/sse")
async def stream_pedidos(loja_id: str = Depends(get_current_loja_id)):
    """
    Server-Sent Events — requer autenticação.
    Usa asyncio.Queue para status updates instantâneos + polling 5s para novos pedidos.
    """
    from zoneinfo import ZoneInfo
    BRT = ZoneInfo("America/Sao_Paulo")

    def _inicio_hoje() -> str:
        return (
            datetime.now(BRT)
            .replace(hour=0, minute=0, second=0, microsecond=0)
            .astimezone(timezone.utc)
            .isoformat()
        )

    async def event_generator():
        ids_conhecidos: set = set()

        # ── Carga inicial (pedidos de hoje) ─────────────────────────────
        try:
            res = supabase_db.table("pedidos") \
                .select(_KANBAN_FULL) \
                .eq("loja_id", loja_id) \
                .gte("criado_em", _inicio_hoje()) \
                .order("criado_em", desc=True) \
                .execute()
            pedidos_iniciais = res.data or []
            ids_conhecidos = {p["id"] for p in pedidos_iniciais}
            yield f"data: {json.dumps({'tipo': 'initial', 'pedidos': pedidos_iniciais})}\n\n"
        except Exception as e:
            logger.error(f"SSE carga inicial falhou: {e}")
            yield f"data: {json.dumps({'tipo': 'initial', 'pedidos': []})}\n\n"

        # ── Registra queue para receber broadcasts ───────────────────────
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        _loja_queues.setdefault(loja_id, []).append(q)

        try:
            while True:
                try:
                    # Espera até 5s por um broadcast (status update instantâneo)
                    evento = await asyncio.wait_for(q.get(), timeout=5.0)
                    yield f"data: {json.dumps(evento)}\n\n"
                except asyncio.TimeoutError:
                    # Polling de fallback: detecta novos pedidos do checkout
                    try:
                        res = supabase_db.table("pedidos") \
                            .select(_KANBAN_FULL) \
                            .eq("loja_id", loja_id) \
                            .gte("criado_em", _inicio_hoje()) \
                            .order("criado_em", desc=True) \
                            .execute()
                        todos = res.data or []
                        novos = [p for p in todos if p["id"] not in ids_conhecidos]
                        if novos:
                            ids_conhecidos.update(p["id"] for p in novos)
                            yield f"data: {json.dumps({'tipo': 'novo_pedido', 'pedidos': novos})}\n\n"
                        else:
                            yield ": ping\n\n"
                    except Exception as e:
                        logger.error(f"SSE poll error: {e}")
                        yield ": error\n\n"
        finally:
            qs = _loja_queues.get(loja_id, [])
            if q in qs:
                qs.remove(q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


# ==========================================
# 3. ROTA PÚBLICA: ACOMPANHAR PEDIDO (cliente)
# ==========================================
@router.get("/acompanhar/{pedido_id}")
def acompanhar_pedido(pedido_id: str):
    """Rota pública — cliente acompanha status pelo ID do pedido."""
    try:
        res = supabase_db.table("pedidos") \
            .select("id, codigo_curto, status, status_pagamento, total, taxa_entrega, tipo_entrega, metodo_pagamento, criado_em, loja_id, cliente_id, itens_pedido(quantidade, observacoes, produtos(nome))") \
            .eq("id", pedido_id) \
            .single() \
            .execute()

        if not res.data:
            raise HTTPException(status_code=404, detail="Pedido não encontrado.")

        pedido = res.data
        loja_id = pedido["loja_id"]
        cliente_id = pedido.get("cliente_id")

        res_loja = supabase_db.table("lojas") \
            .select("nome, cor_primaria, slug, whatsapp_dono") \
            .eq("id", loja_id) \
            .single() \
            .execute()
        loja_info = res_loja.data or {}

        # History: other orders from same client at same loja
        historico = []
        if cliente_id:
            hist_res = supabase_db.table("pedidos") \
                .select("id, codigo_curto, status, total, criado_em, itens_pedido(quantidade, produtos(nome))") \
                .eq("loja_id", loja_id) \
                .eq("cliente_id", cliente_id) \
                .neq("id", pedido_id) \
                .order("criado_em", desc=True) \
                .limit(10) \
                .execute()
            historico = hist_res.data or []

        return {
            "pedido_id": pedido["id"],
            "codigo_curto": pedido.get("codigo_curto"),
            "status": pedido.get("status"),
            "status_pagamento": pedido.get("status_pagamento"),
            "total": pedido.get("total"),
            "taxa_entrega": pedido.get("taxa_entrega"),
            "tipo_entrega": pedido.get("tipo_entrega"),
            "metodo_pagamento": pedido.get("metodo_pagamento"),
            "criado_em": pedido.get("criado_em"),
            "itens": pedido.get("itens_pedido", []),
            "loja_nome": loja_info.get("nome", "Mon Menu"),
            "loja_cor": loja_info.get("cor_primaria", "#ea580c"),
            "loja_slug": loja_info.get("slug", ""),
            "loja_whatsapp": loja_info.get("whatsapp_dono") or "",
            "historico": historico,
        }
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Erro interno.")


# ==========================================
# 4. ROTA DO LOJISTA: PAINEL KANBAN
# ==========================================
@router.get("/painel")
def listar_pedidos_kanban(loja_id: str = Depends(get_current_loja_id)):
    """Painel Kanban — loja_id resolvido do JWT."""
    try:
        from zoneinfo import ZoneInfo
        _BRT = ZoneInfo("America/Sao_Paulo")
        _inicio_hoje = (
            datetime.now(_BRT)
            .replace(hour=0, minute=0, second=0, microsecond=0)
            .astimezone(timezone.utc)
            .isoformat()
        )

        resposta = supabase_db.table("pedidos") \
            .select(_KANBAN_FULL) \
            .eq("loja_id", loja_id) \
            .gte("criado_em", _inicio_hoje) \
            .order("criado_em", desc=True) \
            .execute()

        return {
            "status": "sucesso",
            "total_pedidos": len(resposta.data),
            "pedidos": resposta.data,
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao carregar painel.")


# ==========================================
# 4b. ROTA DO LOJISTA: PEDIDOS POR DATA DE AGENDAMENTO
# ==========================================
@router.get("/agendamentos")
def listar_pedidos_agendamento(
    data: str = Query(..., description="Data no formato YYYY-MM-DD"),
    loja_id: str = Depends(get_current_loja_id),
):
    """Retorna todos os pedidos com agendamento para a data informada."""
    try:
        from datetime import date as _date
        _date.fromisoformat(data)  # valida formato
    except ValueError:
        raise HTTPException(status_code=400, detail="Formato de data inválido. Use YYYY-MM-DD.")
    try:
        resposta = (
            supabase_db.table("pedidos")
            .select(_KANBAN_FULL)
            .eq("loja_id", loja_id)
            .eq("agendamento_data", data)
            .order("agendamento_slot", desc=False)
            .execute()
        )
        return {"pedidos": resposta.data or []}
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao carregar agendamentos.")


# ==========================================
# 5. ROTA DO LOJISTA: ATUALIZAR STATUS
# ==========================================
@router.patch("/{pedido_id}/status")
async def atualizar_status_pedido(
    pedido_id: str,
    payload: PedidoUpdateStatusSchema,
    loja_id: str = Depends(get_current_loja_id),
):
    try:
        update_fields: dict = {"status": payload.status}
        if payload.entregador_id:
            update_fields["entregador_id"] = payload.entregador_id

        # Update guarantees ownership via compound WHERE
        resposta = supabase_db.table("pedidos") \
            .update(update_fields) \
            .eq("id", pedido_id) \
            .eq("loja_id", loja_id) \
            .execute()

        if not resposta.data:
            raise HTTPException(status_code=404, detail="Pedido não encontrado.")

        pedido_atualizado = resposta.data[0]
        whatsapp_data = None

        # ERP: registra receita + deduz estoque quando pedido é confirmado
        if payload.status == "PREPARANDO":
            _registrar_venda_erp(pedido_atualizado)

        # Broadcast status change to all active SSE connections (instant update)
        try:
            fresh_res = supabase_db.table("pedidos") \
                .select(_KANBAN_FULL) \
                .eq("id", pedido_id) \
                .single() \
                .execute()
            if fresh_res.data:
                _broadcast(loja_id, {"tipo": "pedido_atualizado", "pedido": fresh_res.data})
        except Exception:
            pass

        try:
            cliente_id = pedido_atualizado.get("cliente_id")
            if cliente_id:
                res_cliente = supabase_db.table("clientes").select("whatsapp").eq("id", cliente_id).single().execute()
                res_loja = supabase_db.table("lojas") \
                    .select("nome, waba_phone_id, waba_access_token") \
                    .eq("id", loja_id).single().execute()

                telefone = res_cliente.data.get("whatsapp", "") if res_cliente.data else ""
                loja_data = res_loja.data or {}
                nome_loja = loja_data.get("nome", "Mon Menu")
                codigo = pedido_atualizado.get("codigo_curto", "#???")
                tipo_entrega = pedido_atualizado.get("tipo_entrega", "DELIVERY")

                if telefone:
                    disparo = montar_disparo(telefone, codigo, payload.status, nome_loja, tipo_entrega)
                    waba_phone = loja_data.get("waba_phone_id")
                    waba_token = loja_data.get("waba_access_token")

                    if waba_phone and waba_token and disparo.get("mensagem"):
                        enviado = await enviar_whatsapp_business(
                            phone_number_id=waba_phone,
                            access_token=waba_token,
                            telefone_destino=telefone,
                            mensagem=disparo["mensagem"],
                        )
                        whatsapp_data = {**disparo, "enviado_automaticamente": enviado}
                    else:
                        whatsapp_data = {**disparo, "enviado_automaticamente": False}
        except Exception:
            logger.warning("WhatsApp best-effort falhou.")

        return {
            "status": "sucesso",
            "mensagem": f"Pedido avançou para: {payload.status}!",
            "pedido_atualizado": pedido_atualizado,
            "whatsapp": whatsapp_data,
        }

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar status.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao atualizar status.")


# ==========================================
# 6. ROTA PÚBLICA: CANCELAR PEDIDO PIX FALHO
# Usada pelo frontend quando a geração do Pix falha logo após a criação do pedido.
# Só cancela se o pedido ainda estiver com status_pagamento='pendente' e status='PENDENTE'.
# ==========================================
@router.delete("/{pedido_id}/cancelar-pix-falho")
def cancelar_pedido_pix_falho(pedido_id: str):
    try:
        res = supabase_db.table("pedidos").select(
            "id, status, status_pagamento, metodo_pagamento"
        ).eq("id", pedido_id).single().execute()

        if not res.data:
            raise HTTPException(status_code=404, detail="Pedido não encontrado.")

        pedido = res.data

        # Já cancelado — idempotente, retorna ok
        if pedido["status"] == "CANCELADO":
            return {"status": "cancelado"}

        # Só cancela se o pagamento ainda não foi aprovado e o pedido ainda não foi aceito pela cozinha
        if pedido["status_pagamento"] == "aprovado" or pedido["status"] not in ("PENDENTE",):
            raise HTTPException(
                status_code=400,
                detail="Pedido não pode ser cancelado neste estado.",
            )

        supabase_db.table("pedidos").update({
            "status": "CANCELADO",
            "status_pagamento": "cancelado",
        }).eq("id", pedido_id).execute()

        logger.info("[Pix] Pedido %s cancelado por falha na geração do Pix.", pedido_id)
        return {"status": "cancelado"}

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao cancelar pedido pix falho.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao cancelar pedido.")


# ==========================================
# 7. ROTA DO LOJISTA: CONFIRMAR RETIRADA (vitrine_digital)
# Chama a função Postgres confirmar_retirada_vitrine via RPC para garantir
# atomicidade e evitar condição de corrida entre dois operadores simultâneos.
# ==========================================
@router.post("/{pedido_id}/confirmar-retirada")
def confirmar_retirada(
    pedido_id: str,
    loja_id: str = Depends(get_current_loja_id),
):
    """
    Confirma a retirada de um pedido de vitrine_digital.
    Usa a função RPC `confirmar_retirada_vitrine` no Postgres para:
      1. Bloquear o pedido via SELECT FOR UPDATE (evitar clique duplo)
      2. Deduzir quantidade_estoque de cada produto
      3. Atualizar status do pedido para CONCLUIDO
    """
    try:
        # Verifica se o pedido pertence a esta loja
        res = supabase_db.table("pedidos") \
            .select("id, loja_id, status") \
            .eq("id", pedido_id) \
            .single() \
            .execute()

        if not res.data:
            raise HTTPException(status_code=404, detail="Pedido não encontrado.")

        pedido = res.data
        if pedido["loja_id"] != loja_id:
            raise HTTPException(status_code=403, detail="Pedido não pertence a esta loja.")

        if pedido["status"] == "CONCLUIDO":
            return {"status": "ok", "mensagem": "Pedido já confirmado."}

        if pedido["status"] not in ("PENDENTE", "PREPARANDO"):
            raise HTTPException(
                status_code=409,
                detail=f"Pedido não pode ser confirmado (status atual: {pedido['status']}).",
            )

        # Chama a função atômica no Postgres
        rpc_res = supabase_db.rpc(
            "confirmar_retirada_vitrine",
            {"p_pedido_id": pedido_id, "p_loja_id": loja_id},
        ).execute()

        if not rpc_res.data:
            raise HTTPException(status_code=500, detail="Falha ao confirmar retirada no banco.")

        # Transmite atualização via SSE para o painel do lojista
        res_atualizado = supabase_db.table("pedidos") \
            .select(_KANBAN_FULL) \
            .eq("id", pedido_id) \
            .single() \
            .execute()

        if res_atualizado.data:
            _broadcast(loja_id, {"tipo": "pedido_atualizado", "pedido": res_atualizado.data})

        logger.info("[VitrineDigital] Retirada confirmada: pedido %s, loja %s", pedido_id, loja_id)
        return {"status": "ok", "mensagem": "Retirada confirmada e estoque atualizado."}

    except HTTPException:
        raise
    except Exception as exc:
        # Captura erros do RPC (ex: estoque insuficiente, pedido já processado)
        err_str = str(exc)
        if "estoque insuficiente" in err_str.lower():
            raise HTTPException(status_code=409, detail="Estoque insuficiente para um ou mais itens.")
        if "já foi processado" in err_str.lower():
            raise HTTPException(status_code=409, detail="Este pedido já foi processado por outro operador.")
        logger.error("Erro ao confirmar retirada.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao confirmar retirada.")
