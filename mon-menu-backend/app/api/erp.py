# app/api/erp.py
"""
BLOCO 5: ERP Core
Rotas para Transações Financeiras, Insumos e Fichas Técnicas.
Todas requerem autenticação via require_lojista_or_admin.
"""
import logging
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.core.database import supabase_db as supabase
from app.core.security import require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)


# ══════════════════════════════════════════════════════════════════
# SCHEMAS
# ══════════════════════════════════════════════════════════════════

class NovaTransacao(BaseModel):
    tipo: str               # 'RECEITA' ou 'DESPESA'
    descricao: str
    valor: float
    categoria: Optional[str] = None
    metodo_pagamento: Optional[str] = None
    status: str = "PAGO"   # 'PAGO' ou 'PENDENTE'
    data_transacao: Optional[str] = None
    pedido_id: Optional[str] = None
    loja_id: Optional[str] = None   # obrigatório para admin


class NovoInsumo(BaseModel):
    nome: str
    unidade_medida: str = "UN"
    quantidade_atual: float = 0.0
    estoque_minimo: float = 0.0
    loja_id: Optional[str] = None   # obrigatório para admin


class AtualizarInsumo(BaseModel):
    nome: str
    unidade_medida: str
    quantidade_atual: float
    estoque_minimo: float


class AjusteQuantidade(BaseModel):
    quantidade_atual: float


class NovaFicha(BaseModel):
    produto_id: str
    insumo_id: str
    quantidade_necessaria: float
    loja_id: Optional[str] = None   # obrigatório para admin


class AtualizarTransacao(BaseModel):
    tipo: Optional[str] = None
    descricao: Optional[str] = None
    valor: Optional[float] = None
    categoria: Optional[str] = None
    metodo_pagamento: Optional[str] = None
    status: Optional[str] = None
    data_transacao: Optional[str] = None


class AtualizarFicha(BaseModel):
    quantidade_necessaria: float


# ══════════════════════════════════════════════════════════════════
# TRANSAÇÕES FINANCEIRAS
# ══════════════════════════════════════════════════════════════════

@router.get("/transacoes")
async def listar_transacoes(
    mes: Optional[int] = None,
    ano: Optional[int] = None,
    loja_id: Optional[str] = None,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Lista transações da loja. Filtra por mês/ano se fornecidos."""
    if caller is None:
        if not loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin nesta rota.")
        caller = loja_id
    try:
        query = supabase.table("transacoes_financeiras") \
            .select("*") \
            .eq("loja_id", caller) \
            .order("data_transacao", desc=True)

        if mes and ano:
            inicio = f"{ano:04d}-{mes:02d}-01T00:00:00+00:00"
            if mes == 12:
                fim = f"{ano + 1:04d}-01-01T00:00:00+00:00"
            else:
                fim = f"{ano:04d}-{mes + 1:02d}-01T00:00:00+00:00"
            query = query.gte("data_transacao", inicio).lt("data_transacao", fim)

        res = query.execute()
        return res.data or []
    except Exception:
        logger.error("Erro ao listar transações.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao buscar transações.")


@router.post("/transacoes")
async def criar_transacao(
    dados: NovaTransacao,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Cria lançamento manual (principalmente despesas)."""
    if caller is None:
        if not dados.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = dados.loja_id
    else:
        loja_id = caller

    if dados.tipo not in ("RECEITA", "DESPESA"):
        raise HTTPException(status_code=400, detail="tipo deve ser RECEITA ou DESPESA.")
    if dados.status not in ("PAGO", "PENDENTE"):
        raise HTTPException(status_code=400, detail="status deve ser PAGO ou PENDENTE.")

    try:
        payload = {
            "loja_id": loja_id,
            "tipo": dados.tipo,
            "descricao": dados.descricao,
            "valor": dados.valor,
            "categoria": dados.categoria,
            "metodo_pagamento": dados.metodo_pagamento,
            "status": dados.status,
            "data_transacao": dados.data_transacao or datetime.now(timezone.utc).isoformat(),
            "pedido_id": dados.pedido_id,
        }
        res = supabase.table("transacoes_financeiras").insert(payload).execute()
        if not res.data:
            raise HTTPException(status_code=500, detail="Erro ao inserir transação.")
        return {"mensagem": "Transação registrada!", "transacao": res.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar transação.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao registrar transação.")


@router.patch("/transacoes/{transacao_id}")
async def atualizar_transacao(
    transacao_id: str,
    dados: AtualizarTransacao,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Edita campos de uma transação já lançada."""
    campos = {k: v for k, v in dados.model_dump().items() if v is not None}
    if not campos:
        raise HTTPException(status_code=400, detail="Nenhum campo para atualizar.")
    if "tipo" in campos and campos["tipo"] not in ("RECEITA", "DESPESA"):
        raise HTTPException(status_code=400, detail="tipo deve ser RECEITA ou DESPESA.")
    if "status" in campos and campos["status"] not in ("PAGO", "PENDENTE"):
        raise HTTPException(status_code=400, detail="status deve ser PAGO ou PENDENTE.")
    try:
        # Verify record belongs to this loja before update
        existe_q = supabase.table("transacoes_financeiras").select("id").eq("id", transacao_id)
        if caller is not None:
            existe_q = existe_q.eq("loja_id", caller)
        existe = existe_q.maybe_single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Transação não encontrada.")

        update_q = supabase.table("transacoes_financeiras").update(campos).eq("id", transacao_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()

        fresh = supabase.table("transacoes_financeiras").select("*").eq("id", transacao_id).single().execute()
        return {"mensagem": "Transação atualizada!", "transacao": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar transação.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar transação.")


@router.delete("/transacoes/{transacao_id}")
async def deletar_transacao(
    transacao_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        query = supabase.table("transacoes_financeiras").delete().eq("id", transacao_id)
        if caller is not None:
            query = query.eq("loja_id", caller)
        query.execute()
        return {"mensagem": "Transação removida."}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao remover transação.")


# ══════════════════════════════════════════════════════════════════
# INSUMOS
# ══════════════════════════════════════════════════════════════════

@router.get("/insumos")
async def listar_insumos(
    loja_id: Optional[str] = None,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:
        if not loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin nesta rota.")
        caller = loja_id
    try:
        res = supabase.table("insumos") \
            .select("*") \
            .eq("loja_id", caller) \
            .order("nome") \
            .execute()
        return res.data or []
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao buscar insumos.")


@router.post("/insumos")
async def criar_insumo(
    dados: NovoInsumo,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:
        if not dados.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = dados.loja_id
    else:
        loja_id = caller
    try:
        payload = {
            "loja_id": loja_id,
            "nome": dados.nome,
            "unidade_medida": dados.unidade_medida,
            "quantidade_atual": dados.quantidade_atual,
            "estoque_minimo": dados.estoque_minimo,
        }
        res = supabase.table("insumos").insert(payload).execute()
        if not res.data:
            raise HTTPException(status_code=500, detail="Erro ao criar insumo.")
        return {"mensagem": "Insumo criado!", "insumo": res.data[0]}
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Erro ao criar insumo: %s", exc, exc_info=True)
        raise HTTPException(status_code=400, detail=f"Erro ao criar insumo: {exc}")


@router.put("/insumos/{insumo_id}")
async def atualizar_insumo(
    insumo_id: str,
    dados: AtualizarInsumo,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        existe_q = supabase.table("insumos").select("id").eq("id", insumo_id)
        if caller is not None:
            existe_q = existe_q.eq("loja_id", caller)
        existe = existe_q.maybe_single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Insumo não encontrado.")

        update_q = supabase.table("insumos").update({
            "nome": dados.nome,
            "unidade_medida": dados.unidade_medida,
            "quantidade_atual": dados.quantidade_atual,
            "estoque_minimo": dados.estoque_minimo,
        }).eq("id", insumo_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()

        fresh = supabase.table("insumos").select("*").eq("id", insumo_id).single().execute()
        return {"mensagem": "Insumo atualizado!", "insumo": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar insumo.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar insumo.")


@router.patch("/insumos/{insumo_id}/quantidade")
async def ajustar_quantidade(
    insumo_id: str,
    dados: AjusteQuantidade,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Ajuste rápido de quantidade (ex: contagem física de estoque)."""
    try:
        existe_q = supabase.table("insumos").select("id").eq("id", insumo_id)
        if caller is not None:
            existe_q = existe_q.eq("loja_id", caller)
        existe = existe_q.maybe_single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Insumo não encontrado.")

        update_q = supabase.table("insumos") \
            .update({"quantidade_atual": dados.quantidade_atual}) \
            .eq("id", insumo_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()

        fresh = supabase.table("insumos").select("*").eq("id", insumo_id).single().execute()
        return {"mensagem": "Quantidade atualizada!", "insumo": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao ajustar quantidade.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao ajustar quantidade.")


@router.delete("/insumos/{insumo_id}")
async def deletar_insumo(
    insumo_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        query = supabase.table("insumos").delete().eq("id", insumo_id)
        if caller is not None:
            query = query.eq("loja_id", caller)
        query.execute()
        return {"mensagem": "Insumo excluído."}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao excluir insumo.")


# ══════════════════════════════════════════════════════════════════
# FICHAS TÉCNICAS
# ══════════════════════════════════════════════════════════════════

@router.get("/fichas/{produto_id}")
async def listar_ficha_produto(
    produto_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Retorna todos os insumos vinculados a um produto (a receita)."""
    try:
        query = supabase.table("fichas_tecnicas") \
            .select("id, produto_id, quantidade_necessaria, insumos(id, nome, unidade_medida, quantidade_atual, estoque_minimo)") \
            .eq("produto_id", produto_id)
        if caller is not None:
            query = query.eq("loja_id", caller)
        res = query.execute()
        return res.data or []
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao buscar ficha técnica.")


@router.post("/fichas")
async def adicionar_linha_ficha(
    dados: NovaFicha,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:
        if not dados.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = dados.loja_id
    else:
        loja_id = caller
    try:
        payload = {
            "loja_id": loja_id,
            "produto_id": dados.produto_id,
            "insumo_id": dados.insumo_id,
            "quantidade_necessaria": dados.quantidade_necessaria,
        }
        supabase.table("fichas_tecnicas").upsert(
            payload, on_conflict="produto_id,insumo_id"
        ).execute()

        # Fetch the row regardless of upsert returning representation or not
        fresh = supabase.table("fichas_tecnicas") \
            .select("*") \
            .eq("produto_id", dados.produto_id) \
            .eq("insumo_id", dados.insumo_id) \
            .maybe_single().execute()
        if not fresh.data:
            raise HTTPException(status_code=500, detail="Erro ao salvar ficha.")
        return {"mensagem": "Linha adicionada!", "ficha": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao adicionar linha ficha.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao salvar ficha técnica.")


@router.patch("/fichas/{ficha_id}")
async def atualizar_linha_ficha(
    ficha_id: str,
    dados: AtualizarFicha,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Atualiza a quantidade_necessaria de uma linha da ficha técnica."""
    try:
        existe_q = supabase.table("fichas_tecnicas").select("id").eq("id", ficha_id)
        if caller is not None:
            existe_q = existe_q.eq("loja_id", caller)
        existe = existe_q.maybe_single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Linha de ficha não encontrada.")

        update_q = supabase.table("fichas_tecnicas") \
            .update({"quantidade_necessaria": dados.quantidade_necessaria}) \
            .eq("id", ficha_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()

        fresh = supabase.table("fichas_tecnicas").select("*").eq("id", ficha_id).single().execute()
        return {"mensagem": "Quantidade atualizada!", "ficha": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar ficha.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar ficha.")


@router.delete("/fichas/{ficha_id}")
async def remover_linha_ficha(
    ficha_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        query = supabase.table("fichas_tecnicas").delete().eq("id", ficha_id)
        if caller is not None:
            query = query.eq("loja_id", caller)
        query.execute()
        return {"mensagem": "Linha removida da ficha."}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao remover linha.")


# ══════════════════════════════════════════════════════════════════
# BUSINESS INTELLIGENCE — MÉTRICAS
# ══════════════════════════════════════════════════════════════════

@router.get("/metricas")
async def obter_metricas(
    periodo: str = "7d",
    loja_id: Optional[str] = None,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """
    Retorna dados agregados para o dashboard de BI.
    periodo: 'hoje' | '7d' | '30d'
    """
    if caller is None:
        if not loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin nesta rota.")
        caller = loja_id

    from datetime import timedelta
    from collections import defaultdict, Counter
    from zoneinfo import ZoneInfo

    BRT = ZoneInfo("America/Sao_Paulo")

    # Calcula o início do período em horário de Brasília e converte para UTC
    now_brt = datetime.now(BRT)
    if periodo == "hoje":
        # Meia-noite de hoje em Brasília
        inicio_brt = now_brt.replace(hour=0, minute=0, second=0, microsecond=0)
    elif periodo == "7d":
        inicio_brt = now_brt - timedelta(days=7)
    else:  # 30d
        inicio_brt = now_brt - timedelta(days=30)
    inicio_str = inicio_brt.astimezone(timezone.utc).isoformat()

    STATUSES_VALIDOS = ["PENDENTE", "PREPARANDO", "ENTREGA", "CONCLUIDO", "FINALIZADO"]

    try:
        # ── Pedidos no período ──────────────────────────────────────────
        pedidos_res = supabase.table("pedidos") \
            .select("id, total, criado_em, cliente_id") \
            .eq("loja_id", caller) \
            .gte("criado_em", inicio_str) \
            .in_("status", STATUSES_VALIDOS) \
            .execute()
        pedidos = pedidos_res.data or []

        total_pedidos = len(pedidos)
        faturamento_total = sum(float(p.get("total") or 0) for p in pedidos)
        ticket_medio = faturamento_total / total_pedidos if total_pedidos > 0 else 0.0

        # ── Produtos campeões ───────────────────────────────────────────
        pedido_ids = [p["id"] for p in pedidos]
        produtos_campeoes: list = []
        if pedido_ids:
            itens_res = supabase.table("itens_pedido") \
                .select("produto_id, quantidade, produtos(nome)") \
                .in_("pedido_id", pedido_ids) \
                .execute()
            contagem: dict = defaultdict(lambda: {"nome": "", "quantidade": 0})
            for item in (itens_res.data or []):
                pid = item["produto_id"]
                contagem[pid]["nome"] = (item.get("produtos") or {}).get("nome", "Produto")
                contagem[pid]["quantidade"] += int(item.get("quantidade") or 0)
            sorted_prods = sorted(contagem.items(), key=lambda x: x[1]["quantidade"], reverse=True)[:5]
            produtos_campeoes = [{"nome": v["nome"], "quantidade": v["quantidade"]} for _, v in sorted_prods]

        # ── Horários de pico (convertidos para horário de Brasília) ─────
        horarios: dict = defaultdict(int)
        for p in pedidos:
            raw = p.get("criado_em") or ""
            if raw:
                try:
                    dt_utc = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                    dt_brt = dt_utc.astimezone(BRT)
                    horarios[dt_brt.hour] += 1
                except Exception:
                    pass
        horarios_pico = [{"hora": f"{h:02d}h", "pedidos": c} for h, c in sorted(horarios.items())]

        # ── Retenção de clientes ────────────────────────────────────────
        clientes_ids = [p.get("cliente_id") for p in pedidos if p.get("cliente_id")]
        contagem_clientes = Counter(clientes_ids)
        novos = sum(1 for c in contagem_clientes.values() if c == 1)
        recorrentes = sum(1 for c in contagem_clientes.values() if c > 1)

        return {
            "faturamento_total": round(faturamento_total, 2),
            "ticket_medio": round(ticket_medio, 2),
            "total_pedidos": total_pedidos,
            "produtos_campeoes": produtos_campeoes,
            "horarios_pico": horarios_pico,
            "retencao_clientes": {"novos": novos, "recorrentes": recorrentes},
        }
    except Exception:
        logger.error("Erro ao calcular métricas.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao calcular métricas.")


# ══════════════════════════════════════════════════════════════════
# ENTREGADORES
# ══════════════════════════════════════════════════════════════════

class NovoEntregador(BaseModel):
    nome: str
    telefone: Optional[str] = None
    taxa_por_entrega: float = 0.0   # valor por entrega realizada
    valor_diaria: float = 0.0       # valor fixo diário


class AtualizarEntregador(BaseModel):
    nome: Optional[str] = None
    telefone: Optional[str] = None
    taxa_por_entrega: Optional[float] = None
    valor_diaria: Optional[float] = None
    ativo: Optional[bool] = None


@router.get("/entregadores")
async def listar_entregadores(
    loja_id: Optional[str] = None,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:
        if not loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin nesta rota.")
        caller = loja_id
    try:
        res = supabase.table("entregadores") \
            .select("*") \
            .eq("loja_id", caller) \
            .eq("ativo", True) \
            .order("nome") \
            .execute()
        return res.data or []
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao buscar entregadores.")


class NovoEntregadorAdmin(NovoEntregador):
    loja_id: Optional[str] = None


@router.post("/entregadores")
async def criar_entregador(
    dados: NovoEntregadorAdmin,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:
        if not dados.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        caller = dados.loja_id
    try:
        res = supabase.table("entregadores").insert({
            "loja_id": caller,
            "nome": dados.nome,
            "telefone": dados.telefone,
            "taxa_por_entrega": dados.taxa_por_entrega,
            "valor_diaria": dados.valor_diaria,
        }).execute()
        if not res.data:
            raise HTTPException(status_code=500, detail="Erro ao criar entregador.")
        return {"mensagem": "Entregador criado!", "entregador": res.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar entregador.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao criar entregador.")


@router.patch("/entregadores/{entregador_id}")
async def atualizar_entregador(
    entregador_id: str,
    dados: AtualizarEntregador,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    campos = {k: v for k, v in dados.model_dump().items() if v is not None}
    if not campos:
        raise HTTPException(status_code=400, detail="Nenhum campo para atualizar.")
    try:
        existe_q = supabase.table("entregadores").select("id").eq("id", entregador_id)
        if caller is not None:
            existe_q = existe_q.eq("loja_id", caller)
        existe = existe_q.maybe_single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Entregador não encontrado.")

        update_q = supabase.table("entregadores").update(campos).eq("id", entregador_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()

        fresh = supabase.table("entregadores").select("*").eq("id", entregador_id).single().execute()
        return {"mensagem": "Entregador atualizado!", "entregador": fresh.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar entregador.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar entregador.")


@router.delete("/entregadores/{entregador_id}")
async def deletar_entregador(
    entregador_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Soft-delete: marca ativo=false para preservar histórico de pedidos."""
    try:
        update_q = supabase.table("entregadores").update({"ativo": False}).eq("id", entregador_id)
        if caller is not None:
            update_q = update_q.eq("loja_id", caller)
        update_q.execute()
        return {"mensagem": "Entregador removido."}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao remover entregador.")


@router.get("/acerto-entregadores")
async def acerto_entregadores(
    data: Optional[str] = None,
    loja_id: Optional[str] = None,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """
    Retorna breakdown de entregas por motoboy para um dia.
    data: 'YYYY-MM-DD' (padrão: hoje em Brasília)
    """
    if caller is None:
        if not loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin nesta rota.")
        caller = loja_id

    from datetime import timedelta
    from zoneinfo import ZoneInfo

    BRT = ZoneInfo("America/Sao_Paulo")
    now_brt = datetime.now(BRT)

    if data:
        try:
            dia = datetime.strptime(data, "%Y-%m-%d").replace(tzinfo=BRT)
        except ValueError:
            raise HTTPException(status_code=400, detail="data deve ser YYYY-MM-DD.")
    else:
        dia = now_brt.replace(hour=0, minute=0, second=0, microsecond=0)

    inicio = dia.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc).isoformat()
    fim = (dia.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)).astimezone(timezone.utc).isoformat()

    try:
        pedidos_res = supabase.table("pedidos") \
            .select("id, total, codigo_curto, entregador_id, entregadores(id, nome, taxa_por_entrega, valor_diaria)") \
            .eq("loja_id", caller) \
            .eq("tipo_entrega", "DELIVERY") \
            .in_("status", ["ENTREGA", "CONCLUIDO", "FINALIZADO"]) \
            .gte("criado_em", inicio) \
            .lt("criado_em", fim) \
            .execute()

        pedidos = pedidos_res.data or []

        # Agrupa por entregador
        agg: dict = {}
        sem_entregador = []
        for p in pedidos:
            ent = p.get("entregadores")
            if not ent:
                sem_entregador.append(p)
                continue
            eid = ent["id"]
            if eid not in agg:
                agg[eid] = {
                    "entregador_id": eid,
                    "nome": ent["nome"],
                    "taxa_por_entrega": float(ent["taxa_por_entrega"] or 0),
                    "valor_diaria": float(ent["valor_diaria"] or 0),
                    "total_entregas": 0,
                    "valor_total_pedidos": 0.0,
                    "valor_a_pagar": 0.0,
                    "pedidos": [],
                }
            agg[eid]["total_entregas"] += 1
            agg[eid]["valor_total_pedidos"] += float(p.get("total") or 0)
            agg[eid]["pedidos"].append({
                "id": p["id"],
                "codigo_curto": p.get("codigo_curto"),
                "total": float(p.get("total") or 0),
            })

        resultado = []
        for eid, entry in agg.items():
            # diária + por entrega — ambos podem coexistir
            entry["valor_a_pagar"] = round(
                entry["valor_diaria"] + entry["taxa_por_entrega"] * entry["total_entregas"], 2
            )
            entry["valor_total_pedidos"] = round(entry["valor_total_pedidos"], 2)
            resultado.append(entry)

        return {
            "data": dia.strftime("%Y-%m-%d"),
            "entregadores": resultado,
            "sem_entregador": sem_entregador,
        }
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao calcular acerto.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao calcular acerto de entregadores.")
