# app/api/lojas.py
import os
import re
import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from typing import Optional, List, Any
from app.core.database import supabase_db as supabase
from app.core.security import get_current_loja_id, require_admin, require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)

# Fields safe to return to the public (no payment secrets)
_PUBLIC_LOJA_FIELDS = (
    "id, nome, slug, dominio, cor_primaria, logo_url, banner_url, "
    "loja_aberta, horario_funcionamento, tipo_taxa_entrega, taxa_entrega_fixa, "
    "bairros_entrega, cidade_atendimento, endereco_completo, whatsapp_dono, "
    "ativo, created_at, mp_public_key, "
    "store_layout_type, scheduling_mode, scheduling_config, "
    "max_orders_per_slot, scheduling_min_advance_hours, pedidos_online_ativo, "
    "pagamento_online_ativo, vitrine_preset, cor_secundaria"
)

_HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$")


_LAYOUT_TYPES = {"cardapio", "landing_page"}
_SCHEDULING_MODES = {"hourly", "period"}


class NovaLoja(BaseModel):
    nome: str
    slug: str
    whatsapp_dono: str
    cor_primaria: str
    email_dono: str
    cidade_atendimento: Optional[str] = None
    store_layout_type: Optional[str] = "cardapio"

    @field_validator("cor_primaria")
    @classmethod
    def validar_cor(cls, v: str) -> str:
        if not _HEX_RE.match(v):
            raise ValueError("cor_primaria deve ser uma cor hex válida (#rrggbb).")
        return v

    @field_validator("slug")
    @classmethod
    def validar_slug(cls, v: str) -> str:
        if not _SLUG_RE.match(v):
            raise ValueError("slug deve ter 3–50 caracteres alfanuméricos e hífens.")
        return v

    @field_validator("store_layout_type")
    @classmethod
    def validar_layout(cls, v: Optional[str]) -> str:
        v = v or "cardapio"
        if v not in _LAYOUT_TYPES:
            raise ValueError(f"store_layout_type inválido. Use: {_LAYOUT_TYPES}")
        return v


class AdminLayoutUpdate(BaseModel):
    """Campos de layout e agendamento — exclusivos do Admin HQ."""
    store_layout_type: str
    scheduling_mode: Optional[str] = None
    scheduling_config: Optional[Any] = None
    max_orders_per_slot: Optional[int] = None

    @field_validator("store_layout_type")
    @classmethod
    def validar_layout(cls, v: str) -> str:
        if v not in _LAYOUT_TYPES:
            raise ValueError(f"store_layout_type inválido. Use: {_LAYOUT_TYPES}")
        return v

    @field_validator("scheduling_mode")
    @classmethod
    def validar_modo(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in _SCHEDULING_MODES:
            raise ValueError(f"scheduling_mode inválido. Use: {_SCHEDULING_MODES}")
        return v

    @field_validator("max_orders_per_slot")
    @classmethod
    def validar_max(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 1:
            raise ValueError("max_orders_per_slot deve ser pelo menos 1.")
        return v


class BairroEntrega(BaseModel):
    nome: str
    taxa: float


class UpdateLoja(BaseModel):
    loja_aberta: Optional[bool] = None
    horario_funcionamento: Optional[str] = None
    banner_url: Optional[str] = None
    logo_url: Optional[str] = None
    endereco_completo: Optional[str] = None
    tipo_taxa_entrega: Optional[str] = None
    taxa_entrega_fixa: Optional[float] = None
    bairros_entrega: Optional[List[BairroEntrega]] = None
    mp_access_token: Optional[str] = None
    waba_phone_id: Optional[str] = None
    waba_access_token: Optional[str] = None
    cor_primaria: Optional[str] = None
    cidade_atendimento: Optional[str] = None
    pin_cozinha: Optional[str] = None   # use model_fields_set to detect explicit null
    whatsapp_dono: Optional[str] = None
    aceite_automatico: Optional[bool] = None
    # Campos de agendamento — editáveis pelo lojista (apenas para lojas landing_page)
    scheduling_min_advance_hours: Optional[int] = None
    max_orders_per_slot: Optional[int] = None

    @field_validator("scheduling_min_advance_hours")
    @classmethod
    def validar_antecedencia(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 0:
            raise ValueError("scheduling_min_advance_hours não pode ser negativo.")
        return v

    @field_validator("max_orders_per_slot")
    @classmethod
    def validar_max_pedidos(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 1:
            raise ValueError("max_orders_per_slot deve ser pelo menos 1.")
        return v

    @field_validator("cor_primaria")
    @classmethod
    def validar_cor(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and not _HEX_RE.match(v):
            raise ValueError("cor_primaria deve ser uma cor hex válida (#rrggbb).")
        return v


class StatusLoja(BaseModel):
    ativo: bool


class PedidosOnlineStatus(BaseModel):
    pedidos_online_ativo: bool


class PagamentoOnlineStatus(BaseModel):
    pagamento_online_ativo: bool


# ── Admin-only routes ──────────────────────────────────────────────────────────

# AJUSTE 1: De "/" para ""
@router.post("", dependencies=[Depends(require_admin)])
async def criar_loja_mon_menu(loja: NovaLoja):
    try:
        dados_insercao = {
            "nome": loja.nome,
            "slug": loja.slug,
            "whatsapp_dono": loja.whatsapp_dono,
            "cor_primaria": loja.cor_primaria,
            "email_dono": loja.email_dono,
            "dominio": f"monmenu.com.br/{loja.slug}",
            "ativo": True,
            "tipo_taxa_entrega": "FIXA",
            "taxa_entrega_fixa": 0.0,
            "bairros_entrega": [],
            "cidade_atendimento": loja.cidade_atendimento,
            "store_layout_type": loja.store_layout_type or "cardapio",
        }
        resposta = supabase.table("lojas").insert(dados_insercao).execute()
        return {"mensagem": "Loja criada!", "loja": resposta.data[0]}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao criar loja.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao criar loja.")

# AJUSTE 2: De "/" para ""
@router.get("", dependencies=[Depends(require_admin)])
async def listar_lojas():
    try:
        resposta = supabase.table("lojas").select("*").order("created_at", desc=True).execute()
        return resposta.data
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao buscar lojas.")


@router.get("/admin-stats", dependencies=[Depends(require_admin)])
async def obter_stats_admin():
    try:
        lojas_res = supabase.table("lojas").select("id, ativo, onboarding_status, created_at").execute()
        lojas = lojas_res.data or []
        total_lojas   = len(lojas)
        lojas_ativas  = sum(1 for l in lojas if l.get("ativo"))
        lojas_pendentes = sum(1 for l in lojas if l.get("onboarding_status") == "PENDENTE_SETUP")

        pedidos_res = supabase.table("pedidos").select("total").execute()
        gmv = sum(float(p.get("total") or 0) for p in (pedidos_res.data or []))

        # Receita real de vendas da plataforma (Kirvano)
        _MRR_MAP = {"MENSAL": 67.0, "SEMESTRAL": 347 / 6, "ANUAL": 597 / 12, "VITALICIO": 0.0}
        vendas_res = supabase.table("vendas_plataforma").select("valor, plano, status").execute()
        vendas = vendas_res.data or []
        receita_plataforma = sum(float(v["valor"]) for v in vendas if v.get("status") == "ATIVA")
        mrr = sum(_MRR_MAP.get(v["plano"], 0) for v in vendas if v.get("status") == "ATIVA")

        # Fallback para lojas criadas antes da migração (sem vendas registradas)
        if not vendas:
            mrr = lojas_ativas * 50
            receita_plataforma = total_lojas * 150

        return {
            "total_lojas":             total_lojas,
            "lojas_ativas":            lojas_ativas,
            "lojas_pendentes":         lojas_pendentes,
            "gmv":                     round(gmv, 2),
            "mrr":                     round(mrr, 2),
            "receita_plataforma_total": round(receita_plataforma, 2),
            "receita_adesao_total":    round(receita_plataforma, 2),  # compat. com frontend legado
        }
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao calcular estatísticas.")


@router.get("/clientes", dependencies=[Depends(require_admin)])
async def listar_clientes():
    """Lista todas as vendas com dados do cliente e status da loja."""
    try:
        res = (
            supabase.table("vendas_plataforma")
            .select("*, lojas(id, nome, slug, ativo, onboarding_status, cor_primaria, created_at)")
            .order("created_at", desc=True)
            .execute()
        )
        return res.data or []
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao buscar clientes.")


@router.post("/{loja_id}/enviar-acesso", dependencies=[Depends(require_admin)])
async def enviar_acesso_lojista(loja_id: str):
    """
    Cria o usuário no Supabase Auth e envia o e-mail de convite para o cliente.
    Deve ser chamado APÓS o admin configurar as cores e o cardápio da loja.
    """
    try:
        loja_res = (
            supabase.table("lojas")
            .select("email_dono, nome, onboarding_status")
            .eq("id", loja_id)
            .single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Loja não encontrada.")

    loja = loja_res.data
    if loja["onboarding_status"] == "ATIVO":
        raise HTTPException(status_code=400, detail="Acesso já foi enviado para esta loja.")

    frontend_url = os.getenv("FRONTEND_BASE_URL", "https://monmenu-zeta.vercel.app")

    try:
        supabase.auth.admin.invite_user_by_email(
            loja["email_dono"],
            options={"redirect_to": f"{frontend_url}/login"},
        )
    except Exception:
        logger.error("Falha ao enviar convite para %s.", loja["email_dono"], exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao enviar convite. Tente novamente.")

    supabase.table("lojas").update({
        "ativo":             True,
        "onboarding_status": "ATIVO",
    }).eq("id", loja_id).execute()

    logger.info("Acesso enviado para loja %s (%s).", loja_id, loja["email_dono"])
    return {"mensagem": f"Convite enviado com sucesso para {loja['email_dono']}!"}


@router.get("/admin-lojas-stats", dependencies=[Depends(require_admin)])
async def obter_lojas_com_stats():
    try:
        lojas_res = supabase.table("lojas").select("*").order("created_at", desc=True).execute()
        lojas = lojas_res.data or []

        try:
            pedidos_res = supabase.table("pedidos").select("loja_id,total,created_at").execute()
            pedidos = pedidos_res.data or []
        except Exception:
            logger.warning("[admin-lojas-stats] Falha ao buscar pedidos — continuando sem stats.", exc_info=True)
            pedidos = []

        agg: dict = {}
        for p in pedidos:
            lid = p.get("loja_id")
            if not lid:
                continue
            if lid not in agg:
                agg[lid] = {"count": 0, "gmv": 0.0, "ultimo": None}
            agg[lid]["count"] += 1
            agg[lid]["gmv"] += float(p.get("total") or 0)
            created = p.get("created_at")
            if created and (not agg[lid]["ultimo"] or created > agg[lid]["ultimo"]):
                agg[lid]["ultimo"] = created

        result = []
        for loja in lojas:
            lid = loja["id"]
            stats = agg.get(lid, {"count": 0, "gmv": 0.0, "ultimo": None})
            result.append({
                **loja,
                "total_pedidos": stats["count"],
                "gmv_loja": round(stats["gmv"], 2),
                "ultimo_pedido": stats["ultimo"],
            })
        return result
    except Exception:
        raise HTTPException(status_code=500, detail="Erro ao buscar lojas.")


@router.patch("/{loja_id}/status", dependencies=[Depends(require_admin)])
async def alterar_status_loja(loja_id: str, status: StatusLoja):
    try:
        resposta = supabase.table("lojas").update({"ativo": status.ativo}).eq("id", loja_id).execute()
        return {"mensagem": "Status atualizado!", "loja": resposta.data[0]}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao alterar status.")


@router.patch("/{loja_id}/pedidos-online", dependencies=[Depends(require_admin)])
async def alterar_pedidos_online(loja_id: str, status: PedidosOnlineStatus):
    try:
        resposta = (
            supabase.table("lojas")
            .update({"pedidos_online_ativo": status.pedidos_online_ativo})
            .eq("id", loja_id)
            .execute()
        )
        return {"mensagem": "Pedidos online atualizado!", "loja": resposta.data[0]}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao alterar pedidos online.")


@router.patch("/{loja_id}/pagamento-online", dependencies=[Depends(require_admin)])
async def alterar_pagamento_online(loja_id: str, status: PagamentoOnlineStatus):
    try:
        resposta = (
            supabase.table("lojas")
            .update({"pagamento_online_ativo": status.pagamento_online_ativo})
            .eq("id", loja_id)
            .execute()
        )
        return {"mensagem": "Pagamento online atualizado!", "loja": resposta.data[0]}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao alterar pagamento online.")


@router.delete("/{loja_id}", dependencies=[Depends(require_admin)])
async def deletar_loja(loja_id: str):
    try:
        supabase.table("lojas").delete().eq("id", loja_id).execute()
        return {"mensagem": "Loja excluída."}
    except Exception:
        raise HTTPException(status_code=400, detail="Erro ao excluir loja.")


@router.patch("/{loja_id}/layout", dependencies=[Depends(require_admin)])
async def atualizar_layout_loja(loja_id: str, dados: AdminLayoutUpdate):
    """
    Define o tipo de layout e configurações de agendamento da loja.
    Exclusivo do Admin HQ — lojista não tem acesso.
    """
    try:
        existe = supabase.table("lojas").select("id").eq("id", loja_id).single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Loja não encontrada.")

        payload: dict = {"store_layout_type": dados.store_layout_type}

        if dados.store_layout_type == "landing_page":
            if not dados.scheduling_mode:
                raise HTTPException(
                    status_code=400,
                    detail="scheduling_mode é obrigatório para lojas do tipo landing_page.",
                )
            payload["scheduling_mode"] = dados.scheduling_mode
            payload["scheduling_config"] = dados.scheduling_config
            payload["max_orders_per_slot"] = dados.max_orders_per_slot or 5
        else:
            # Ao reverter para cardápio, limpa as config de agendamento
            payload["scheduling_mode"] = None
            payload["scheduling_config"] = None
            payload["max_orders_per_slot"] = None

        supabase.table("lojas").update(payload).eq("id", loja_id).execute()
        atualizada = supabase.table("lojas").select("*").eq("id", loja_id).single().execute()
        return {"mensagem": "Layout atualizado!", "loja": atualizada.data}

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar layout da loja.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar layout.")


# ── Lojista-only routes ────────────────────────────────────────────────────────

@router.get("/{loja_id}")
async def obter_detalhes_da_loja(
    loja_id: str,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Admin vê qualquer loja. Lojista só vê a sua."""
    if caller is not None and caller != loja_id:
        raise HTTPException(status_code=403, detail="Acesso negado.")
    try:
        resposta = supabase.table("lojas").select("*").eq("id", loja_id).single().execute()
        return resposta.data
    except Exception:
        raise HTTPException(status_code=404, detail="Loja não encontrada.")


@router.put("/{loja_id}")
async def atualizar_loja(
    loja_id: str,
    dados: UpdateLoja,
    caller: Optional[str] = Depends(require_lojista_or_admin),
):
    """Admin atualiza qualquer loja. Lojista só atualiza a sua."""
    if caller is not None and caller != loja_id:
        raise HTTPException(status_code=403, detail="Acesso negado.")

    try:
        update_payload: dict = {}

        if dados.loja_aberta is not None:
            update_payload["loja_aberta"] = dados.loja_aberta
        if dados.horario_funcionamento is not None:
            update_payload["horario_funcionamento"] = dados.horario_funcionamento
        if dados.banner_url is not None:
            update_payload["banner_url"] = dados.banner_url
        if dados.logo_url is not None:
            update_payload["logo_url"] = dados.logo_url
        if dados.endereco_completo is not None:
            update_payload["endereco_completo"] = dados.endereco_completo
        if dados.tipo_taxa_entrega is not None:
            if dados.tipo_taxa_entrega not in ("FIXA", "BAIRROS"):
                raise HTTPException(status_code=400, detail="tipo_taxa_entrega inválido.")
            update_payload["tipo_taxa_entrega"] = dados.tipo_taxa_entrega
        if dados.taxa_entrega_fixa is not None:
            update_payload["taxa_entrega_fixa"] = dados.taxa_entrega_fixa
        if dados.bairros_entrega is not None:
            update_payload["bairros_entrega"] = [b.model_dump() for b in dados.bairros_entrega]
        if dados.mp_access_token is not None:
            update_payload["mp_access_token"] = dados.mp_access_token or None
        if dados.waba_phone_id is not None:
            update_payload["waba_phone_id"] = dados.waba_phone_id or None
        if dados.waba_access_token is not None:
            update_payload["waba_access_token"] = dados.waba_access_token or None
        if dados.cor_primaria is not None:
            update_payload["cor_primaria"] = dados.cor_primaria
        if dados.cidade_atendimento is not None:
            update_payload["cidade_atendimento"] = dados.cidade_atendimento or None
        # pin_cozinha: use model_fields_set so explicit null (remove PIN) is detected
        if "pin_cozinha" in dados.model_fields_set:
            update_payload["pin_cozinha"] = dados.pin_cozinha.strip() if dados.pin_cozinha else None
        if dados.whatsapp_dono is not None:
            update_payload["whatsapp_dono"] = dados.whatsapp_dono.strip() or None
        if dados.aceite_automatico is not None:
            update_payload["aceite_automatico"] = dados.aceite_automatico
        if dados.scheduling_min_advance_hours is not None:
            update_payload["scheduling_min_advance_hours"] = dados.scheduling_min_advance_hours
        if dados.max_orders_per_slot is not None:
            update_payload["max_orders_per_slot"] = dados.max_orders_per_slot

        if not update_payload:
            raise HTTPException(status_code=400, detail="Nenhum campo para atualizar.")

        # Verify record exists before update (update returns empty when RLS blocks silently)
        existe = supabase.table("lojas").select("id").eq("id", loja_id).single().execute()
        if not existe.data:
            raise HTTPException(status_code=404, detail="Loja não encontrada.")

        supabase.table("lojas").update(update_payload).eq("id", loja_id).execute()

        # Return fresh state after update
        atualizada = supabase.table("lojas").select("*").eq("id", loja_id).single().execute()
        return {"mensagem": "Loja atualizada!", "loja": atualizada.data}
    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao atualizar loja.", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro ao atualizar loja.")


# ── Public routes ──────────────────────────────────────────────────────────────

@router.get("/slug/{slug}")
async def obter_loja_por_slug(slug: str):
    """Busca pública — retorna apenas campos não-sensíveis da loja."""
    try:
        resposta = (
            supabase.table("lojas")
            .select(_PUBLIC_LOJA_FIELDS)
            .eq("slug", slug)
            .single()
            .execute()
        )
        if not resposta.data:
            raise HTTPException(status_code=404, detail="Loja não encontrada.")
        return resposta.data
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=404, detail="Vitrine indisponível.")