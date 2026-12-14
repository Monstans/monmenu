# app/api/clientes.py
import logging
from fastapi import APIRouter, Depends, HTTPException
from app.core.database import supabase_db as supabase
from app.core.security import get_current_loja_id

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/{loja_id}")
async def listar_clientes(
    loja_id: str,
    caller_loja_id: str = Depends(get_current_loja_id),
):
    """Lista clientes da loja — apenas para o lojista dono."""
    if caller_loja_id != loja_id:
        raise HTTPException(status_code=403, detail="Acesso negado.")
    try:
        res = (
            supabase.table("clientes")
            .select("id, nome, whatsapp, total_gasto, quantidade_pedidos, criado_em, ultimo_pedido_em")
            .eq("loja_id", loja_id)
            .execute()
        )
        return res.data
    except Exception:
        logger.error("Erro ao listar clientes.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao buscar clientes.")
