# app/api/webhooks.py
import hmac
import logging
import re
import secrets
import unicodedata
import os
import re as _re
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict

from app.core.database import supabase_db as supabase
from app.core.email import enviar_boas_vindas

logger = logging.getLogger(__name__)

router = APIRouter()

# ── Helpers ────────────────────────────────────────────────────────────────────

_VALOR_PLANO: dict[str, float] = {
    "MENSAL": 67.0,
    "SEMESTRAL": 347.0,
    "ANUAL": 597.0,
    "VITALICIO": 550.0,
}

def _valor_por_plano(plano: str) -> float:
    return _VALOR_PLANO.get(plano, 0.0)


def _gerar_slug(nome: str) -> str:
    """Converte nome da loja em slug URL-safe com sufixo aleatório p/ evitar colisão."""
    nfkd = unicodedata.normalize("NFKD", nome)
    ascii_str = nfkd.encode("ascii", "ignore").decode("ascii")
    slug_base = re.sub(r"[^a-z0-9]+", "-", ascii_str.lower()).strip("-")
    sufixo = secrets.token_hex(3)           # ex: "a1b2c3" — 6 chars
    return f"{slug_base[:28]}-{sufixo}"    # máx ~35 chars


def _detectar_plano(nome_produto: str) -> str:
    """Extrai o plano a partir do nome do produto cadastrado na Kirvano."""
    nome_lower = nome_produto.lower()
    if "vitalic" in nome_lower or "vitali" in nome_lower:
        return "VITALICIO"
    if "anual" in nome_lower:
        return "ANUAL"
    if "semestral" in nome_lower:
        return "SEMESTRAL"
    return "MENSAL"


# ── Pydantic Schemas ───────────────────────────────────────────────────────────
# ConfigDict extra="allow" absorve qualquer campo extra que a Kirvano enviar
# sem quebrar a validação — útil para payload evolutivo.

class KirvanoCustomer(BaseModel):
    model_config = ConfigDict(extra="allow")

    name: str
    email: str
    phone_number: Optional[str] = None
    document: Optional[str] = None


class KirvanoProduct(BaseModel):
    model_config = ConfigDict(extra="allow")

    id: Optional[str] = None
    name: str


class KirvanoPayment(BaseModel):
    model_config = ConfigDict(extra="allow")

    method: Optional[str] = None
    amount: Optional[int] = None        # centavos (ex: 59700 = R$597)
    status: Optional[str] = None
    installments: Optional[int] = None


class KirvanoWebhookPayload(BaseModel):
    """
    Schema flexível para o payload da Kirvano.
    A Kirvano envia 'products' como array (inclui order bumps).
    O campo legado 'product' (singular) também é aceito para retrocompatibilidade.
    """
    model_config = ConfigDict(extra="allow")

    event: str                                      # ex: "SALE_APPROVED"
    sale_id: Optional[str] = None
    total_price: Optional[str] = None              # ex: "R$ 597,00" — usado como fallback
    customer: KirvanoCustomer
    products: Optional[List[KirvanoProduct]] = None  # formato real da Kirvano
    product: Optional[KirvanoProduct] = None        # formato legado (fallback)
    payment: Optional[KirvanoPayment] = None

    def primeiro_produto(self) -> Optional[KirvanoProduct]:
        """Retorna o primeiro produto não-order-bump, ou o primeiro produto da lista."""
        if self.products:
            # Prefere produto principal (is_order_bump=False)
            for p in self.products:
                extras = p.model_extra or {}
                if not extras.get("is_order_bump", False):
                    return p
            return self.products[0]
        return self.product

    def valor_venda(self) -> float:
        """Extrai o valor real da venda. Tenta payment.amount, depois total_price, depois tabela."""
        if self.payment and self.payment.amount:
            return round(self.payment.amount / 100, 2)
        if self.total_price:
            try:
                limpo = _re.sub(r"[^\d,]", "", self.total_price).replace(",", ".")
                return float(limpo)
            except ValueError:
                pass
        return 0.0


# Eventos que representam compra concluída
APPROVED_EVENTS = {"PAYMENT_APPROVED", "PURCHASE_APPROVED", "SALE_APPROVED"}


# ── Background task ────────────────────────────────────────────────────────────

def _provisionar_lojista(payload: KirvanoWebhookPayload) -> None:
    """
    Roda em background após o 200 OK já ter sido enviado à Kirvano.

    Fluxo:
    1. Verifica idempotência (e-mail já existe?).
    2. Cria a loja como INATIVA (onboarding_status='PENDENTE_SETUP').
       O Auth user NÃO é criado aqui — só quando o admin clicar em "Enviar Acesso"
       após configurar cores e cardápio.
    3. Registra a venda em `vendas_plataforma` para o faturamento do admin.
    """
    email    = payload.customer.email
    nome     = payload.customer.name
    telefone = payload.customer.phone_number or ""
    sale_id  = payload.sale_id

    produto = payload.primeiro_produto()
    if not produto:
        logger.error("[Kirvano] Nenhum produto encontrado no payload para %s.", email)
        return
    plano = _detectar_plano(produto.name)

    # Valor real: tenta payment.amount → total_price → tabela interna
    valor = payload.valor_venda() or _valor_por_plano(plano)

    # ── 1. Idempotência ────────────────────────────────────────────────────────
    try:
        existente = (
            supabase.table("lojas")
            .select("id")
            .eq("email_dono", email)
            .maybeSingle()
            .execute()
        )
        if existente.data:
            logger.warning("[Kirvano] E-mail já existe: %s — ignorando.", email)
            return
    except Exception:
        logger.error("[Kirvano] Erro ao verificar duplicidade para %s.", email, exc_info=True)
        return

    # ── 2. Criar loja inativa (sem Auth user) ─────────────────────────────────
    slug = _gerar_slug(nome)
    try:
        loja_resp = supabase.table("lojas").insert({
            "nome":              nome,
            "slug":              slug,
            "dominio":           slug,
            "email_dono":        email,
            "whatsapp_dono":     telefone,
            "plano":             plano,
            "ativo":             False,             # inativa até admin enviar acesso
            "onboarding_status": "PENDENTE_SETUP",  # sinaliza que precisa de config
            "cor_primaria":      "#ea580c",
        }).execute()
        loja_id = loja_resp.data[0]["id"]
        logger.info("[Kirvano] Loja pendente criada: id=%s email=%s plano=%s", loja_id, email, plano)
    except Exception:
        logger.error("[Kirvano] Falha ao criar loja para %s.", email, exc_info=True)
        return

    # ── 3. Registrar venda ────────────────────────────────────────────────────
    try:
        supabase.table("vendas_plataforma").insert({
            "loja_id":         loja_id,
            "email_cliente":   email,
            "nome_cliente":    nome,
            "telefone_cliente": telefone,
            "plano":           plano,
            "valor":           valor,
            "kirvano_sale_id": sale_id,
        }).execute()
        logger.info("[Kirvano] ✅ Venda registrada: R$ %.2f | %s | %s", valor, plano, email)
    except Exception:
        logger.error("[Kirvano] Falha ao registrar venda para %s.", email, exc_info=True)
        return  # não envia e-mail se não conseguiu registrar a venda

    # ── 4. E-mail de boas-vindas + coleta de dados do cardápio ────────────────
    enviar_boas_vindas(email, nome, plano)


# ── Endpoint ───────────────────────────────────────────────────────────────────

@router.post("/webhook/kirvano", status_code=200, tags=["Webhooks"])
async def kirvano_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    token: Optional[str] = Header(default=None),          # Header: token: <secret>
    authorization: Optional[str] = Header(default=None),  # Fallback: Authorization: Bearer <secret>
) -> dict[str, str]:
    """
    Recebe notificações de compra da Kirvano.
    - Lê o corpo bruto (sem Pydantic) para nunca retornar 422.
    - Valida o webhook secret via header.
    - Para eventos PAYMENT_APPROVED, provisiona o tenant em background.
    - Retorna 200 imediatamente para evitar timeout da Kirvano.
    """

    # ── Lê corpo bruto e loga para diagnóstico ─────────────────────────────────
    raw_body = await request.body()
    logger.info("[Kirvano] Payload bruto recebido: %s", raw_body.decode("utf-8", errors="replace"))

    try:
        import json as _json
        data = _json.loads(raw_body)
    except Exception:
        logger.error("[Kirvano] Payload não é JSON válido.")
        return {"status": "ignorado"}

    # ── Validação do token ─────────────────────────────────────────────────────
    webhook_secret = os.getenv("KIRVANO_WEBHOOK_SECRET", "")
    if not webhook_secret:
        logger.critical("[Kirvano] KIRVANO_WEBHOOK_SECRET não configurado no servidor.")
        raise HTTPException(status_code=500, detail="Servidor mal configurado.")

    token_recebido = token or ""
    if not token_recebido and authorization:
        token_recebido = authorization.removeprefix("Bearer ").strip()

    if not token_recebido:
        logger.warning("[Kirvano] Requisição sem token recebida de %s.", request.client)
        raise HTTPException(status_code=401, detail="Token ausente.")

    if not hmac.compare_digest(token_recebido.encode(), webhook_secret.encode()):
        logger.warning("[Kirvano] Token inválido recebido de %s.", request.client)
        raise HTTPException(status_code=401, detail="Token inválido.")

    # ── Parseia com Pydantic (agora com log em caso de falha) ──────────────────
    try:
        payload = KirvanoWebhookPayload(**data)
    except Exception as exc:
        logger.error("[Kirvano] Falha ao parsear payload: %s | dados: %s", exc, data)
        return {"status": "recebido"}  # sempre 200 para a Kirvano não retentar

    # ── Roteamento por evento ──────────────────────────────────────────────────
    evento = payload.event.upper()
    logger.info("[Kirvano] Evento: %s | cliente: %s", evento, payload.customer.email)

    if evento in APPROVED_EVENTS:
        background_tasks.add_task(_provisionar_lojista, payload)
    else:
        logger.info("[Kirvano] Evento '%s' ignorado (não implementado).", evento)

    return {"status": "recebido"}


# ══════════════════════════════════════════════════════════════════════════════
# MERCADO PAGO — Webhook genérico (multi-tenant)
# ══════════════════════════════════════════════════════════════════════════════
#
# URL de notificação: https://api.monmenu.com.br/api/v1/webhooks/mercadopago
#
# Fluxo:
#   1. MP envia POST com { type: "payment", data: { id: "PAYMENT_ID" } }
#   2. Backend busca o pedido pelo mp_payment_id no banco
#   3. Busca o mp_access_token da loja dona do pedido (multi-tenant)
#   4. Consulta a API do MP com o token da loja para confirmar o status real
#   5. Atualiza pedidos.status_pagamento no banco
# ══════════════════════════════════════════════════════════════════════════════

_MP_API = "https://api.mercadopago.com"

_MP_STATUS_MAP: dict[str, str] = {
    "approved": "aprovado",
    "pending": "pendente",
    "in_process": "pendente",
    "authorized": "pendente",
    "cancelled": "recusado",
    "rejected": "recusado",
    "refunded": "reembolsado",
    "charged_back": "reembolsado",
}


@router.post("/api/v1/webhooks/mercadopago", status_code=200, tags=["Webhooks"])
async def mercadopago_webhook(request: Request):
    """
    Webhook genérico do Mercado Pago — recebe notificações de pagamento,
    consulta a API do MP com o token da loja e atualiza o pedido.
    """
    import httpx as _httpx

    body = await request.body()
    logger.info("[MP] Webhook recebido: %s", body.decode("utf-8", errors="replace"))

    try:
        data = __import__("json").loads(body)
    except Exception:
        logger.warning("[MP] Payload não é JSON válido.")
        return {"status": "ok"}

    # MP envia vários tipos — só nos interessa "payment"
    if data.get("type") != "payment" and data.get("action") != "payment.updated":
        logger.info("[MP] Tipo ignorado: %s / %s", data.get("type"), data.get("action"))
        return {"status": "ok"}

    payment_id_raw = data.get("data", {}).get("id")

    # Sanitização: payment IDs do MP são sempre inteiros
    try:
        payment_id = int(payment_id_raw)
    except (TypeError, ValueError):
        logger.warning("[MP] payment_id inválido: %s", payment_id_raw)
        return {"status": "ok"}

    # ── Buscar pedido pelo mp_payment_id ──────────────────────────────────────
    pedido_res = supabase.table("pedidos").select(
        "id, status_pagamento, status, loja_id"
    ).eq("mp_payment_id", str(payment_id)).maybe_single().execute()

    pedido = pedido_res.data if pedido_res else None

    if not pedido:
        logger.warning("[MP] Pedido não encontrado para payment_id %s. Ignorando.", payment_id)
        return {"status": "ok"}

    pedido_id = pedido["id"]
    loja_id = pedido["loja_id"]

    # ── Buscar token da loja (multi-tenant) ──────────────────────────────────
    loja_res = supabase.table("lojas").select(
        "mp_access_token, aceite_automatico"
    ).eq("id", loja_id).single().execute()

    mp_token = (loja_res.data or {}).get("mp_access_token") if loja_res else None

    if not mp_token:
        logger.error("[MP] Loja %s sem mp_access_token. Pedido %s.", loja_id, pedido_id)
        return {"status": "ok"}

    # ── Consultar API do MP para confirmar status real ────────────────────────
    try:
        async with _httpx.AsyncClient(timeout=10) as client:
            mp_res = await client.get(
                f"{_MP_API}/v1/payments/{payment_id}",
                headers={"Authorization": f"Bearer {mp_token}"},
            )

        if mp_res.status_code != 200:
            logger.warning("[MP] API retornou %s para payment %s.", mp_res.status_code, payment_id)
            return {"status": "ok"}

        mp_data = mp_res.json()
        mp_status = mp_data.get("status", "")
        nosso_status = _MP_STATUS_MAP.get(mp_status, "pendente")

        logger.info(
            "[MP] Payment %s → status MP: %s → nosso: %s (pedido %s)",
            payment_id, mp_status, nosso_status, pedido_id,
        )

        # ── Atualizar pedido ─────────────────────────────────────────────────
        update_data: dict = {"status_pagamento": nosso_status}

        # Se aprovado, mover pedido para fila da cozinha (ou direto para preparação)
        if nosso_status == "aprovado" and pedido.get("status") not in ("PENDENTE", "PREPARANDO"):
            aceite_auto = (loja_res.data or {}).get("aceite_automatico", False)
            if aceite_auto:
                update_data["status"] = "PREPARANDO"
                logger.info("[MP] Aceite automático ativo — pedido %s direto para PREPARANDO.", pedido_id)
            else:
                update_data["status"] = "PENDENTE"

        supabase.table("pedidos").update(update_data).eq("id", pedido_id).execute()

    except Exception:
        logger.error("[MP] Erro ao processar webhook para pedido %s.", pedido_id, exc_info=True)

    return {"status": "ok"}
