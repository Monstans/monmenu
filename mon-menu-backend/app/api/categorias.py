# app/api/categorias.py
import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from app.core.database import supabase_db as supabase
from app.core.security import require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)


class NovaCategoria(BaseModel):
    nome: str
    loja_id: Optional[str] = None  # obrigatório para admin; ignorado para lojistas


@router.post("/")
async def criar_categoria(
    categoria: NovaCategoria,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:  # admin
        if not categoria.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = categoria.loja_id
    else:  # lojista
        loja_id = caller
    try:
        dados_insercao = {"loja_id": loja_id, "nome": categoria.nome, "ordem": 0}
        resposta = supabase.table("categorias").insert(dados_insercao).execute()
        return {"mensagem": "Categoria criada!", "categoria": resposta.data[0]}
    except Exception:
        logger.error("Erro ao criar categoria.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao criar categoria.")


@router.get("/{loja_id}")
async def listar_categorias_da_loja(loja_id: str):
    """Rota pública — usada pela vitrine do cliente."""
    try:
        resposta = supabase.table("categorias").select("*").eq("loja_id", loja_id).execute()
        return resposta.data
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao buscar categorias.")
