# app/api/opcionais.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from app.core.database import supabase_db as supabase

router = APIRouter()

# ─── Schemas ──────────────────────────────────────────────────────────────

class NovoGrupo(BaseModel):
    loja_id: str
    nome: str
    min_escolhas: int = 0
    max_escolhas: int = 1
    tipo: str = 'OPCAO'   # 'OPCAO' | 'INGREDIENTE'

class EdicaoGrupo(BaseModel):
    nome: Optional[str] = None
    min_escolhas: Optional[int] = None
    max_escolhas: Optional[int] = None

class NovoItem(BaseModel):
    nome: str
    preco_adicional: float = 0.0   # ingredientes sempre 0, opcionais podem ter custo

class EdicaoItem(BaseModel):
    nome: Optional[str] = None
    preco_adicional: Optional[float] = None


# ─── Grupos ───────────────────────────────────────────────────────────────

@router.get("/grupos/{loja_id}")
async def listar_grupos(loja_id: str):
    try:
        res = supabase.table("grupos_opcionais") \
            .select("id, loja_id, nome, min_escolhas, max_escolhas, tipo, itens_opcionais(id, nome, preco_adicional, ativo)") \
            .eq("loja_id", loja_id) \
            .eq("ativo", True) \
            .order("nome") \
            .execute()
        return res.data
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/grupos")
async def criar_grupo(grupo: NovoGrupo):
    try:
        res = supabase.table("grupos_opcionais").insert({
            "loja_id": grupo.loja_id,
            "nome": grupo.nome,
            "min_escolhas": grupo.min_escolhas,
            "max_escolhas": grupo.max_escolhas,
            "tipo": grupo.tipo,
            "ativo": True
        }).execute()
        return {"mensagem": "Grupo criado!", "grupo": res.data[0]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/grupos/{grupo_id}")
async def editar_grupo(grupo_id: str, dados: EdicaoGrupo):
    try:
        update = {k: v for k, v in dados.dict().items() if v is not None}
        res = supabase.table("grupos_opcionais").update(update).eq("id", grupo_id).execute()
        return {"mensagem": "Grupo atualizado!", "grupo": res.data[0]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/grupos/{grupo_id}")
async def deletar_grupo(grupo_id: str):
    try:
        supabase.table("produto_x_grupo").delete().eq("grupo_id", grupo_id).execute()
        supabase.table("itens_opcionais").delete().eq("grupo_id", grupo_id).execute()
        supabase.table("grupos_opcionais").delete().eq("id", grupo_id).execute()
        return {"mensagem": "Grupo excluído!"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── Itens ────────────────────────────────────────────────────────────────

@router.post("/grupos/{grupo_id}/itens")
async def criar_item(grupo_id: str, item: NovoItem):
    """Cria um item dentro de um grupo, herdando o loja_id do grupo pai."""
    try:
        grupo = supabase.table("grupos_opcionais").select("loja_id").eq("id", grupo_id).single().execute()
        loja_id = grupo.data["loja_id"]
        res = supabase.table("itens_opcionais").insert({
            "grupo_id": grupo_id,
            "loja_id": loja_id,
            "nome": item.nome,
            "preco_adicional": item.preco_adicional,
            "ativo": True
        }).execute()
        return {"mensagem": "Item adicionado!", "item": res.data[0]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/itens/{item_id}")
async def editar_item(item_id: str, dados: EdicaoItem):
    try:
        update = {k: v for k, v in dados.dict().items() if v is not None}
        res = supabase.table("itens_opcionais").update(update).eq("id", item_id).execute()
        return {"mensagem": "Item atualizado!", "item": res.data[0]}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/itens/{item_id}")
async def deletar_item(item_id: str):
    try:
        supabase.table("itens_opcionais").delete().eq("id", item_id).execute()
        return {"mensagem": "Item excluído!"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── Vínculo Produto ↔ Grupo ─────────────────────────────────────────────

@router.get("/produto/{produto_id}/grupos-vinculados")
async def listar_vinculos(produto_id: str):
    try:
        res = supabase.table("produto_x_grupo") \
            .select("grupo_id") \
            .eq("produto_id", produto_id) \
            .execute()
        return [row["grupo_id"] for row in res.data]
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/vincular/{produto_id}/{grupo_id}")
async def vincular(produto_id: str, grupo_id: str):
    try:
        supabase.table("produto_x_grupo").insert({
            "produto_id": produto_id,
            "grupo_id": grupo_id
        }).execute()
        return {"mensagem": "Grupo vinculado ao produto!"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/desvincular/{produto_id}/{grupo_id}")
async def desvincular(produto_id: str, grupo_id: str):
    try:
        supabase.table("produto_x_grupo") \
            .delete() \
            .eq("produto_id", produto_id) \
            .eq("grupo_id", grupo_id) \
            .execute()
        return {"mensagem": "Grupo desvinculado do produto!"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
