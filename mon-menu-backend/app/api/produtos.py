# app/api/produtos.py
import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from app.core.database import supabase_db as supabase
from app.core.security import require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)


class NovoProduto(BaseModel):
    categoria_id: str
    nome: str
    descricao: Optional[str] = None
    preco_custo: float = 0.0
    preco_venda: float
    preco_promocional: Optional[float] = None
    imagem_url: Optional[str] = None
    loja_id: Optional[str] = None  # obrigatório para admin; ignorado para lojistas
    prazo_producao_dias: Optional[int] = None  # None = pronta entrega
    quantidade_estoque: Optional[int] = None   # None = ilimitado
    cores_disponiveis: Optional[str] = None    # "Preto, Branco, Azul"
    tamanhos_disponiveis: Optional[str] = None # "P, M, G, GG"


class EdicaoProduto(BaseModel):
    categoria_id: str
    nome: str
    descricao: Optional[str] = None
    preco_custo: float = 0.0
    preco_venda: float
    preco_promocional: Optional[float] = None
    imagem_url: Optional[str] = None
    prazo_producao_dias: Optional[int] = None
    quantidade_estoque: Optional[int] = None
    cores_disponiveis: Optional[str] = None
    tamanhos_disponiveis: Optional[str] = None


class StatusProduto(BaseModel):
    ativo: bool


@router.post("/")
async def criar_produto(
    produto: NovoProduto,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    if caller is None:  # admin
        if not produto.loja_id:
            raise HTTPException(status_code=400, detail="loja_id obrigatório para admin.")
        loja_id = produto.loja_id
    else:  # lojista
        loja_id = caller
    try:
        dados_insercao: dict = {
            "loja_id": loja_id,
            "categoria_id": produto.categoria_id,
            "nome": produto.nome,
            "descricao": produto.descricao,
            "preco_custo": produto.preco_custo,
            "preco_venda": produto.preco_venda,
            "imagem_url": produto.imagem_url,
            "ativo": True,
        }
        if produto.preco_promocional is not None:
            dados_insercao["preco_promocional"] = produto.preco_promocional
        if produto.prazo_producao_dias is not None:
            dados_insercao["prazo_producao_dias"] = produto.prazo_producao_dias
        if produto.quantidade_estoque is not None:
            dados_insercao["quantidade_estoque"] = produto.quantidade_estoque
        if produto.cores_disponiveis is not None:
            dados_insercao["cores_disponiveis"] = produto.cores_disponiveis
        if produto.tamanhos_disponiveis is not None:
            dados_insercao["tamanhos_disponiveis"] = produto.tamanhos_disponiveis
        resposta = supabase.table("produtos").insert(dados_insercao).execute()
        if not resposta.data:
            raise HTTPException(status_code=500, detail="Erro ao criar produto.")
        return {"mensagem": "Produto criado!", "produto": resposta.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar produto.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao criar produto.")


@router.get("/{loja_id}")
async def listar_produtos_da_loja(loja_id: str):
    """Rota pública — usada pela vitrine do cliente."""
    try:
        resposta = supabase.table("produtos").select("*").eq("loja_id", loja_id).execute()
        return resposta.data
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao buscar produtos.")


@router.get("/{produto_id}/opcionais")
async def buscar_opcionais_do_produto(produto_id: str):
    """Rota pública — usada pela vitrine para montar o modal de opcionais."""
    try:
        res_prod = supabase.table("produtos").select("id").eq("id", produto_id).single().execute()
        if not res_prod.data:
            raise HTTPException(status_code=404, detail="Produto não encontrado.")

        res = (
            supabase.table("produto_x_grupo")
            .select("grupos_opcionais(id, nome, min_escolhas, max_escolhas, ativo, tipo, itens_opcionais(id, nome, preco_adicional, ativo))")
            .eq("produto_id", produto_id)
            .execute()
        )
        grupos = []
        for row in res.data:
            grupo = row.get("grupos_opcionais")
            if grupo and grupo.get("ativo", True):
                grupo["itens_opcionais"] = [
                    item for item in grupo.get("itens_opcionais", [])
                    if item.get("ativo", True)
                ]
                grupos.append(grupo)
        return grupos
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao buscar opcionais.")


def _assert_owns_produto(produto_id: str, loja_id: str) -> None:
    """Raises 403 if the produto does not belong to loja_id."""
    res = supabase.table("produtos").select("loja_id").eq("id", produto_id).single().execute()
    if not res.data or res.data["loja_id"] != loja_id:
        raise HTTPException(status_code=403, detail="Acesso negado.")


@router.put("/{produto_id}")
async def editar_produto(
    produto_id: str,
    produto: EdicaoProduto,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        if caller is not None:
            _assert_owns_produto(produto_id, caller)
        dados_update: dict = {
            "categoria_id": produto.categoria_id,
            "nome": produto.nome,
            "descricao": produto.descricao,
            "preco_custo": produto.preco_custo,
            "preco_venda": produto.preco_venda,
            "preco_promocional": produto.preco_promocional,
            "imagem_url": produto.imagem_url,
            "prazo_producao_dias": produto.prazo_producao_dias,
            "quantidade_estoque": produto.quantidade_estoque,
            "cores_disponiveis": produto.cores_disponiveis,
            "tamanhos_disponiveis": produto.tamanhos_disponiveis,
        }
        resposta = supabase.table("produtos").update(dados_update).eq("id", produto_id).execute()
        if not resposta.data:
            raise HTTPException(status_code=404, detail="Produto não encontrado.")
        return {"mensagem": "Produto atualizado!", "produto": resposta.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao editar produto.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao editar produto.")


@router.patch("/{produto_id}/status")
async def alterar_status_produto(
    produto_id: str,
    status: StatusProduto,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        if caller is not None:
            _assert_owns_produto(produto_id, caller)
        resposta = supabase.table("produtos").update({"ativo": status.ativo}).eq("id", produto_id).execute()
        return {"mensagem": "Visibilidade atualizada!", "produto": resposta.data[0]}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao mudar status.")


@router.delete("/{produto_id}")
async def deletar_produto(
    produto_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    try:
        if caller is not None:
            _assert_owns_produto(produto_id, caller)
        supabase.table("produtos").delete().eq("id", produto_id).execute()
        return {"mensagem": "Excluído!"}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao excluir produto.")
