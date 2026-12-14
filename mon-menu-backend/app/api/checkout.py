# app/api/checkout.py
import logging
from datetime import datetime, date, timezone
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, field_validator
from typing import List, Optional, Dict, Any
from app.core.database import supabase_db as supabase
from app.core.limiter import limiter
from app.api.horarios import verificar_loja_aberta

router = APIRouter()
logger = logging.getLogger(__name__)

_TIPO_ENTREGA_VALIDO = {"entrega", "delivery", "retirada", "ENTREGA", "DELIVERY", "RETIRADA"}


class ItemPedido(BaseModel):
    produto_id: str
    nome: str
    preco: float
    quantidade: int
    observacoes: Optional[str] = None
    cor_tamanho: Optional[str] = None  # usado por lojas vitrine_digital

    @field_validator("quantidade")
    @classmethod
    def validar_quantidade(cls, v: int) -> int:
        if v < 1 or v > 100:
            raise ValueError("Quantidade deve ser entre 1 e 100.")
        return v


_STATUS_ATIVOS_SLOT = {"PENDENTE", "PREPARANDO", "ENTREGA", "NA_RUA", "CONCLUIDO"}


class DadosCheckout(BaseModel):
    loja_id: str
    nome_cliente: str
    telefone_cliente: str
    itens: List[ItemPedido]
    valor_total: float
    opcionais_total: float = 0.0
    custo_total: float
    tipo_entrega: str
    endereco_entrega: Optional[Dict[str, Any]] = None
    metodo_pagamento: str
    taxa_entrega: float = 0.0
    bairro_entrega: Optional[str] = None
    # Campos de agendamento — obrigatórios para lojas do tipo landing_page
    agendamento_data: Optional[str] = None   # "YYYY-MM-DD"
    agendamento_slot: Optional[str] = None   # "manha" | "09:00" | etc.

    @field_validator("tipo_entrega")
    @classmethod
    def validar_tipo_entrega(cls, v: str) -> str:
        normalizado = v.upper()
        # 'entrega' é alias de 'delivery' (frontend legado)
        if normalizado == "ENTREGA":
            normalizado = "DELIVERY"
        if normalizado not in {"DELIVERY", "RETIRADA"}:
            raise ValueError(f"tipo_entrega inválido: {v}")
        return normalizado

    @field_validator("metodo_pagamento")
    @classmethod
    def validar_pagamento(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("metodo_pagamento não pode ser vazio.")
        return v

    @field_validator("valor_total")
    @classmethod
    def validar_valor(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("valor_total deve ser positivo.")
        return v

    @field_validator("agendamento_data")
    @classmethod
    def validar_data_agendamento(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        try:
            data_obj = date.fromisoformat(v)
        except ValueError:
            raise ValueError("agendamento_data deve estar no formato YYYY-MM-DD.")
        if data_obj < date.today():
            raise ValueError("agendamento_data não pode ser uma data passada.")
        return v


@router.post("/")
@limiter.limit("5/minute")
async def processar_checkout(request: Request, dados: DadosCheckout):
    try:
        # ── Verificar se loja está aberta ──────────────────────────────────
        res_loja = supabase.table("lojas").select(
            "loja_aberta, aceite_automatico, store_layout_type, max_orders_per_slot, pedidos_online_ativo, pagamento_online_ativo"
        ).eq("id", dados.loja_id).single().execute()

        loja_info = res_loja.data or {}
        if not loja_info.get("pedidos_online_ativo", True):
            raise HTTPException(status_code=400, detail="Esta loja não está aceitando pedidos online no momento.")

        # Bloqueia pagamento online (Mercado Pago) se o toggle estiver desativado
        if not loja_info.get("pagamento_online_ativo", True):
            if dados.metodo_pagamento.upper().startswith("ONLINE"):
                raise HTTPException(
                    status_code=400,
                    detail="Esta loja não aceita pagamento online no momento. Escolha pagamento na entrega/retirada.",
                )

        if not loja_info.get("loja_aberta", True):
            raise HTTPException(status_code=400, detail="A loja está fechada no momento.")

        layout_type = loja_info.get("store_layout_type", "cardapio")
        is_landing_page = layout_type == "landing_page"
        is_vitrine_digital = layout_type == "vitrine_digital"

        # Lojas do tipo cardápio verificam horário de funcionamento.
        # landing_page e vitrine_digital não bloqueiam por horário.
        if not is_landing_page and not is_vitrine_digital:
            aberta, motivo = verificar_loja_aberta(dados.loja_id)
            if not aberta:
                raise HTTPException(status_code=400, detail=motivo)

        aceite_auto = loja_info.get("aceite_automatico", False)

        # ── Validar agendamento (apenas para landing_page) ─────────────────
        agendamento_data_bd = None
        agendamento_slot_bd = None

        if is_landing_page:
            if not dados.agendamento_data or not dados.agendamento_slot:
                raise HTTPException(
                    status_code=400,
                    detail="agendamento_data e agendamento_slot são obrigatórios para este tipo de loja.",
                )

            max_por_slot = int(loja_info.get("max_orders_per_slot") or 5)

            # Contar pedidos ativos nesse slot para garantir que ainda há vaga
            res_contagem = (
                supabase.table("pedidos")
                .select("id, status")
                .eq("loja_id", dados.loja_id)
                .eq("agendamento_data", dados.agendamento_data)
                .eq("agendamento_slot", dados.agendamento_slot)
                .execute()
            )
            pedidos_slot = [
                p for p in (res_contagem.data or [])
                if p.get("status") in _STATUS_ATIVOS_SLOT
            ]
            if len(pedidos_slot) >= max_por_slot:
                raise HTTPException(
                    status_code=409,
                    detail="Este horário já está lotado. Por favor, escolha outro.",
                )

            agendamento_data_bd = dados.agendamento_data
            agendamento_slot_bd = dados.agendamento_slot

        # ── CRM: upsert do cliente ──────────────────────────────────────────
        res_cliente = supabase.table("clientes") \
            .select("*") \
            .eq("loja_id", dados.loja_id) \
            .eq("whatsapp", dados.telefone_cliente) \
            .execute()

        agora = datetime.now(timezone.utc).isoformat()
        if res_cliente.data:
            cliente_id = res_cliente.data[0]["id"]
            novo_total = float(res_cliente.data[0].get("total_gasto") or 0) + dados.valor_total
            novos_pedidos = int(res_cliente.data[0].get("quantidade_pedidos") or 0) + 1
            supabase.table("clientes").update({
                "total_gasto": novo_total,
                "quantidade_pedidos": novos_pedidos,
                "ultimo_pedido_em": agora,
            }).eq("id", cliente_id).execute()
        else:
            res_novo = supabase.table("clientes").insert({
                "loja_id": dados.loja_id,
                "nome": dados.nome_cliente,
                "whatsapp": dados.telefone_cliente,
                "total_gasto": dados.valor_total,
                "quantidade_pedidos": 1,
                "ultimo_pedido_em": agora,
            }).execute()
            cliente_id = res_novo.data[0]["id"]

        # ── ANTI-FRAUDE: re-calcula preços direto do banco ──────────────────
        subtotal_real = 0.0
        custo_total = 0.0
        itens_salvos = []

        for item in dados.itens:
            res_prod = supabase.table("produtos") \
                .select("preco_venda, preco_custo, preco_promocional, ativo, loja_id") \
                .eq("id", item.produto_id) \
                .single() \
                .execute()

            if not res_prod.data:
                raise HTTPException(status_code=404, detail="Produto não encontrado.")

            # Verify product belongs to this store (prevents cross-store ordering)
            if res_prod.data["loja_id"] != dados.loja_id:
                raise HTTPException(status_code=400, detail="Produto inválido.")

            preco_base = float(res_prod.data["preco_venda"])
            preco_promo = res_prod.data.get("preco_promocional")
            preco_real = float(preco_promo) if preco_promo else preco_base
            custo_unitario = float(res_prod.data.get("preco_custo") or 0)

            subtotal_real += preco_real * item.quantidade
            custo_total += custo_unitario * item.quantidade
            itens_salvos.append({**item.dict(), "preco": preco_real, "custo_unitario": custo_unitario})

        # Anti-fraude: valor não pode ser menor que o preço base dos produtos
        if dados.valor_total < subtotal_real - 0.10:
            logger.warning(
                "Tentativa de preço abaixo do base. Frontend=%.2f Base=%.2f Loja=%s",
                dados.valor_total, subtotal_real, dados.loja_id,
            )
            raise HTTPException(
                status_code=400,
                detail="Valor do pedido abaixo do preço dos produtos. Recarregue e tente novamente.",
            )

        total_real = dados.valor_total + dados.taxa_entrega

        endereco_completo = dados.endereco_entrega or {}
        if dados.bairro_entrega:
            endereco_completo["bairro"] = dados.bairro_entrega

        is_online = dados.metodo_pagamento.upper().startswith("ONLINE")
        # Pedidos online (Pix ou Cartão) ficam PENDENTE até pagamento confirmado.
        # Pedidos não-online (entrega) vão direto para PREPARANDO se aceite_auto.
        status_inicial = "PENDENTE"
        if not is_online and aceite_auto:
            status_inicial = "PREPARANDO"

        novo_pedido = {
            "loja_id": dados.loja_id,
            "cliente_id": cliente_id,
            "itens": [i.dict() for i in dados.itens],
            "subtotal": dados.valor_total,
            "taxa_entrega": dados.taxa_entrega,
            "total": total_real,
            "custo_total": custo_total,
            "tipo_entrega": dados.tipo_entrega,
            "endereco_entrega": endereco_completo if endereco_completo else None,
            "metodo_pagamento": dados.metodo_pagamento,
            "status": status_inicial,
            "status_pagamento": "pendente" if is_online else "aprovado",
            "agendamento_data": agendamento_data_bd,
            "agendamento_slot": agendamento_slot_bd,
        }
        res_pedido = supabase.table("pedidos").insert(novo_pedido).execute()
        pedido_data = res_pedido.data[0]
        pedido_id = pedido_data["id"]

        itens_pedido_rows = []
        for i, item in enumerate(dados.itens):
            # Para vitrine_digital, cor_tamanho é acrescentado às observações
            obs_parts = []
            if item.cor_tamanho:
                obs_parts.append(item.cor_tamanho)
            if item.observacoes:
                obs_parts.append(item.observacoes)
            obs_final = " · ".join(obs_parts) if obs_parts else None

            itens_pedido_rows.append({
                "pedido_id": pedido_id,
                "produto_id": item.produto_id,
                "quantidade": item.quantidade,
                "preco_unitario": itens_salvos[i]["preco"],
                "custo_unitario": itens_salvos[i]["custo_unitario"],
                "observacoes": obs_final,
            })
        if itens_pedido_rows:
            supabase.table("itens_pedido").insert(itens_pedido_rows).execute()

        return {
            "mensagem": "Sucesso!",
            "codigo_curto": pedido_data.get("codigo_curto"),
            "pedido_id": pedido_id,
        }

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro no checkout.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao processar pedido.")
