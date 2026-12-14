# app/api/pdv.py
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from typing import List, Optional
from app.core.database import supabase_db as supabase
from app.core.security import require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)


class ItemPDV(BaseModel):
    produto_id: str
    nome: str
    preco: float
    quantidade: int

    @field_validator("quantidade")
    @classmethod
    def validar_qtd(cls, v: int) -> int:
        if v < 1 or v > 999:
            raise ValueError("Quantidade inválida.")
        return v


class VendaPDV(BaseModel):
    nome_cliente: Optional[str] = "Cliente Balcão"
    telefone_cliente: Optional[str] = None
    itens: List[ItemPDV]
    desconto_tipo: Optional[str] = "valor"   # "valor" | "percentual"
    desconto_valor: float = 0.0
    metodo_pagamento: str
    loja_id: Optional[str] = None  # obrigatório apenas para admin


@router.post("/venda")
async def criar_venda_pdv(
    dados: VendaPDV,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Cria uma venda no PDV — sempre CONCLUIDO, não verifica horários nem pedidos_online."""
    # Resolve loja_id
    if caller is not None:
        loja_id = caller
    else:
        if not dados.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = dados.loja_id

    if not dados.itens:
        raise HTTPException(status_code=400, detail="Nenhum item no pedido.")

    try:
        # ── Recalcula preços pelo banco (segurança) ────────────────────────
        subtotal = 0.0
        custo_total = 0.0
        itens_salvos = []

        for item in dados.itens:
            res = (
                supabase.table("produtos")
                .select("preco_venda, preco_custo, preco_promocional, ativo, loja_id")
                .eq("id", item.produto_id)
                .single()
                .execute()
            )
            if not res.data:
                raise HTTPException(status_code=404, detail=f"Produto {item.nome} não encontrado.")
            if res.data["loja_id"] != loja_id:
                raise HTTPException(status_code=400, detail="Produto não pertence a esta loja.")

            preco_base = float(res.data["preco_venda"])
            preco_promo = res.data.get("preco_promocional")
            preco_real = float(preco_promo) if preco_promo else preco_base
            custo_unit = float(res.data.get("preco_custo") or 0)

            subtotal += preco_real * item.quantidade
            custo_total += custo_unit * item.quantidade
            itens_salvos.append({**item.dict(), "preco": preco_real})

        # ── Aplica desconto ───────────────────────────────────────────────
        if dados.desconto_tipo == "percentual":
            desconto_aplicado = subtotal * (dados.desconto_valor / 100)
        else:
            desconto_aplicado = dados.desconto_valor

        total = max(0.0, subtotal - desconto_aplicado)

        # ── CRM: upsert cliente ───────────────────────────────────────────
        cliente_id = None
        agora = datetime.now(timezone.utc).isoformat()
        telefone = (dados.telefone_cliente or "").replace(r"\D", "").strip()

        if telefone:
            res_cli = (
                supabase.table("clientes")
                .select("*")
                .eq("loja_id", loja_id)
                .eq("whatsapp", telefone)
                .execute()
            )
            if res_cli.data:
                cliente_id = res_cli.data[0]["id"]
                novo_total = float(res_cli.data[0].get("total_gasto") or 0) + total
                novos_pedidos = int(res_cli.data[0].get("quantidade_pedidos") or 0) + 1
                supabase.table("clientes").update({
                    "total_gasto": novo_total,
                    "quantidade_pedidos": novos_pedidos,
                    "ultimo_pedido_em": agora,
                }).eq("id", cliente_id).execute()
            else:
                res_novo = supabase.table("clientes").insert({
                    "loja_id": loja_id,
                    "nome": dados.nome_cliente or "Cliente Balcão",
                    "whatsapp": telefone,
                    "total_gasto": total,
                    "quantidade_pedidos": 1,
                    "ultimo_pedido_em": agora,
                }).execute()
                cliente_id = res_novo.data[0]["id"]

        # ── Cria pedido como CONCLUIDO diretamente ────────────────────────
        pedido_payload = {
            "loja_id": loja_id,
            "cliente_id": cliente_id,
            "itens": [i.dict() for i in dados.itens],
            "subtotal": subtotal,
            "taxa_entrega": 0.0,
            "total": total,
            "custo_total": custo_total,
            "tipo_entrega": "RETIRADA",
            "metodo_pagamento": dados.metodo_pagamento,
            "status": "CONCLUIDO",
            "status_pagamento": "aprovado",
            "origem": "PDV",
        }
        if cliente_id is None and dados.nome_cliente:
            # Sem telefone — guarda o nome como texto livre no pedido
            pedido_payload["nome_cliente_avulso"] = dados.nome_cliente

        res_pedido = supabase.table("pedidos").insert(pedido_payload).execute()
        pedido_data = res_pedido.data[0]
        pedido_id = pedido_data["id"]

        # ── itens_pedido ─────────────────────────────────────────────────
        itens_rows = [
            {
                "pedido_id": pedido_id,
                "produto_id": item["produto_id"],
                "quantidade": item["quantidade"],
                "preco_unitario": item["preco"],
                "observacoes": None,
            }
            for item in itens_salvos
        ]
        supabase.table("itens_pedido").insert(itens_rows).execute()

        logger.info("PDV venda criada: pedido %s loja %s total R$ %.2f", pedido_id, loja_id, total)

        return {
            "mensagem": "Venda registrada!",
            "pedido_id": pedido_id,
            "codigo_curto": pedido_data.get("codigo_curto"),
            "total": total,
            "desconto_aplicado": desconto_aplicado,
        }

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar venda PDV.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro interno ao registrar venda.")
