# app/api/vitrine.py
import logging
from fastapi import APIRouter, HTTPException
from app.core.database import supabase_db as supabase

router = APIRouter()
logger = logging.getLogger(__name__)

# Public fields only — never expose payment tokens or internal secrets
_LOJA_PUBLIC = (
    "id, nome, slug, dominio, cor_primaria, logo_url, banner_url, "
    "loja_aberta, horario_funcionamento, tipo_taxa_entrega, taxa_entrega_fixa, "
    "bairros_entrega, cidade_atendimento, endereco_completo, whatsapp_dono, ativo"
)


@router.get("/{slug}")
async def buscar_vitrine_completa(slug: str):
    try:
        res_loja = supabase.table("lojas").select(_LOJA_PUBLIC).eq("slug", slug).execute()

        if not res_loja.data:
            raise HTTPException(status_code=404, detail="Loja não encontrada.")

        loja = res_loja.data[0]
        loja_id = loja["id"]

        res_cat = supabase.table("categorias").select("*").eq("loja_id", loja_id).execute()
        res_prod = supabase.table("produtos").select("*").eq("loja_id", loja_id).eq("ativo", True).execute()

        return {
            "loja": loja,
            "categorias": res_cat.data,
            "produtos": res_prod.data,
        }
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao buscar vitrine.", exc_info=True)
        raise HTTPException(status_code=400, detail="Vitrine indisponível.")
