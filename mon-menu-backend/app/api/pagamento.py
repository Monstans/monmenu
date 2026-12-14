# app/api/pagamento.py
"""
Pagamento via Mercado Pago — Checkout Transparente (API de Pagamentos).

Arquitetura multi-tenant:
  - Cada loja tem seu próprio `mp_access_token` salvo no banco.
  - Na criação do pagamento, o backend busca o token da loja dona do pedido.
  - Nenhum token global é usado.

Rotas:
  POST /criar-pix/{pedido_id}   — Cria pagamento Pix e retorna QR code.
  GET  /status/{pedido_id}      — Frontend polla o status do pagamento.

Webhook genérico em: /api/v1/webhooks/mercadopago (vive em webhooks.py)
"""
import logging
import os
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import httpx

from app.core.database import supabase_db as supabase
from app.core.security import get_current_loja_id

router = APIRouter()
logger = logging.getLogger(__name__)

MP_API = "https://api.mercadopago.com"
BACKEND_BASE = os.environ.get("BACKEND_BASE_URL", "https://api.monmenu.com.br")
FRONTEND_BASE = os.environ.get("FRONTEND_BASE_URL", "https://monmenu.com.br")
MP_CLIENT_ID = os.environ.get("MP_CLIENT_ID", "")
MP_CLIENT_SECRET = os.environ.get("MP_CLIENT_SECRET", "")


# ── Helpers ────────────────────────────────────────────────────────────────────

async def _get_pedido_com_loja(pedido_id: str) -> dict:
    """Busca pedido + dados da loja (incluindo mp_access_token)."""
    res = supabase.table("pedidos").select(
        "*, lojas(id, nome, slug, mp_access_token), clientes(nome, whatsapp)"
    ).eq("id", pedido_id).single().execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Pedido não encontrado.")
    return res.data


def _get_mp_token(pedido: dict) -> str:
    """Extrai o access_token do MP da loja vinculada ao pedido."""
    loja = pedido.get("lojas") or {}
    token = loja.get("mp_access_token")
    if not token:
        raise HTTPException(
            status_code=400,
            detail="Loja não configurou o Mercado Pago.",
        )
    return token


# ── Criar Pix (Checkout Transparente) ─────────────────────────────────────────

@router.post("/criar-pix/{pedido_id}")
async def criar_pix(pedido_id: str):
    """Cria pagamento Pix via API de Pagamentos do MP e retorna o QR code."""
    pedido = await _get_pedido_com_loja(pedido_id)
    token = _get_mp_token(pedido)
    loja = pedido.get("lojas") or {}

    expiracao = (datetime.now(timezone.utc) + timedelta(minutes=6)).strftime("%Y-%m-%dT%H:%M:%S.000-03:00")

    # Payer: MP aceita email genérico mas exige domínio real; usamos gmail como fallback seguro.
    # CPF/identification não é obrigatório para Pix via OAuth (lojista já verificado).
    cliente = pedido.get("clientes") or {}
    nome_cliente = cliente.get("nome", "Cliente")
    partes = nome_cliente.strip().split()
    primeiro = partes[0] if partes else "Cliente"
    ultimo = partes[-1] if len(partes) > 1 else "MonMenu"

    payload = {
        "payment_method_id": "pix",
        "transaction_amount": float(pedido["total"]),
        "description": f"Pedido {pedido.get('codigo_curto', pedido_id[:8])} - {loja.get('nome', 'MonMenu')}",
        "payer": {
            "email": f"cliente.{pedido_id[:8]}@gmail.com",
            "first_name": primeiro,
            "last_name": ultimo,
        },
        "external_reference": pedido_id,
        "notification_url": f"{BACKEND_BASE}/api/v1/webhooks/mercadopago",
        "date_of_expiration": expiracao,
    }

    async with httpx.AsyncClient(timeout=15) as client:
        res = await client.post(
            f"{MP_API}/v1/payments",
            json=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "X-Idempotency-Key": f"{pedido_id}-{uuid.uuid4().hex[:8]}",
            },
        )

    if res.status_code not in (200, 201):
        mp_error = res.text
        logger.error("[MP] Erro ao criar Pix: status=%s body=%s", res.status_code, mp_error)
        # Expõe o erro real do MP para facilitar diagnóstico
        try:
            mp_detail = res.json().get("message") or res.json().get("error") or mp_error
        except Exception:
            mp_detail = mp_error
        raise HTTPException(status_code=400, detail=f"Erro MP: {mp_detail}")

    data = res.json()

    supabase.table("pedidos").update({
        "mp_payment_id": str(data["id"]),
        "status_pagamento": "pendente",
    }).eq("id", pedido_id).execute()

    pix = data.get("point_of_interaction", {}).get("transaction_data", {})
    return {
        "payment_id": data["id"],
        "qr_code": pix.get("qr_code"),
        "qr_code_base64": pix.get("qr_code_base64"),
        "expiracao": data.get("date_of_expiration"),
    }


# ── Checkout Bricks (Cartão — tokenizado no browser) ─────────────────────────

class DadosCartao(BaseModel):
    token: str
    payment_method_id: str
    issuer_id: str
    payer_email: str
    installments: int = 1


@router.post("/criar-pagamento-cartao/{pedido_id}")
async def criar_pagamento_cartao(pedido_id: str, dados: DadosCartao):
    """
    Processa pagamento com cartão usando token do Checkout Bricks.
    O token é gerado no browser pelo SDK do MP — dados do cartão nunca
    chegam ao nosso servidor.
    """
    pedido = await _get_pedido_com_loja(pedido_id)
    token = _get_mp_token(pedido)
    loja = pedido.get("lojas") or {}
    cliente = pedido.get("clientes") or {}

    payload = {
        "transaction_amount": float(pedido["total"]),
        "token": dados.token,
        "installments": dados.installments,
        "payment_method_id": dados.payment_method_id,
        "issuer_id": dados.issuer_id,
        "payer": {
            "email": dados.payer_email,
            "first_name": (cliente.get("nome") or "Cliente").split()[0],
        },
        "external_reference": pedido_id,
        "notification_url": f"{BACKEND_BASE}/api/v1/webhooks/mercadopago",
        "description": f"Pedido {pedido.get('codigo_curto', pedido_id[:8])} - {loja.get('nome', 'MonMenu')}",
    }

    async with httpx.AsyncClient(timeout=15) as client:
        res = await client.post(
            f"{MP_API}/v1/payments",
            json=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "X-Idempotency-Key": f"card-{pedido_id}-{uuid.uuid4().hex[:8]}",
            },
        )

    if res.status_code not in (200, 201):
        mp_error = res.text
        logger.error("[MP] Erro ao processar cartão: status=%s body=%s", res.status_code, mp_error)
        try:
            mp_detail = res.json().get("message") or res.json().get("error") or mp_error
        except Exception:
            mp_detail = mp_error
        raise HTTPException(status_code=400, detail=f"Erro MP: {mp_detail}")

    data = res.json()
    mp_status = data.get("status")

    update_data: dict = {"mp_payment_id": str(data["id"])}

    if mp_status == "approved":
        update_data["status_pagamento"] = "aprovado"
        aceite_auto = loja.get("aceite_automatico", False)
        if aceite_auto:
            update_data["status"] = "PREPARANDO"
    elif mp_status in ("in_process", "pending", "authorized"):
        update_data["status_pagamento"] = "pendente"
    else:
        update_data["status_pagamento"] = "recusado"

    supabase.table("pedidos").update(update_data).eq("id", pedido_id).execute()

    logger.info("[MP] Cartão pedido=%s status=%s detail=%s", pedido_id, mp_status, data.get("status_detail"))
    return {
        "payment_id": data["id"],
        "status": mp_status,
        "status_detail": data.get("status_detail"),
    }


# ── Checkout Pro (Cartão de Crédito/Débito — fallback redirect) ──────────────

@router.post("/criar-checkout-pro/{pedido_id}")
async def criar_checkout_pro(pedido_id: str):
    """
    Cria uma preferência de pagamento no Mercado Pago (Checkout Pro).
    Retorna a URL para redirecionar o cliente para pagar com cartão.
    """
    pedido = await _get_pedido_com_loja(pedido_id)
    token = _get_mp_token(pedido)
    loja = pedido.get("lojas") or {}
    cliente = pedido.get("clientes") or {}
    slug_loja = loja.get("slug", "")

    # Itens da preferência — buscamos do banco para ter preços corretos
    res_itens = supabase.table("itens_pedido").select(
        "quantidade, preco_unitario, produtos(nome)"
    ).eq("pedido_id", pedido_id).execute()

    items_mp = []
    for it in (res_itens.data or []):
        nome_prod = (it.get("produtos") or {}).get("nome", "Produto")
        items_mp.append({
            "title": nome_prod,
            "quantity": it["quantidade"],
            "unit_price": float(it["preco_unitario"]),
            "currency_id": "BRL",
        })

    if not items_mp:
        # Fallback: um item com o total
        items_mp = [{
            "title": f"Pedido {pedido.get('codigo_curto', pedido_id[:8])}",
            "quantity": 1,
            "unit_price": float(pedido["total"]),
            "currency_id": "BRL",
        }]

    payload = {
        "items": items_mp,
        "payer": {
            "name": cliente.get("nome", "Cliente"),
            "phone": {"number": cliente.get("whatsapp", "")},
        },
        "external_reference": pedido_id,
        "notification_url": f"{BACKEND_BASE}/api/v1/webhooks/mercadopago",
        "back_urls": {
            "success": f"{FRONTEND_BASE}/acompanhar/{pedido_id}?pagamento=sucesso",
            "failure": f"{FRONTEND_BASE}/{slug_loja}/checkout?pagamento=falhou",
            "pending": f"{FRONTEND_BASE}/acompanhar/{pedido_id}?pagamento=pendente",
        },
        "auto_return": "approved",
        "statement_descriptor": loja.get("nome", "MonMenu")[:22],
    }

    async with httpx.AsyncClient(timeout=15) as client:
        res = await client.post(
            f"{MP_API}/checkout/preferences",
            json=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "X-Idempotency-Key": f"pref-{pedido_id}-{uuid.uuid4().hex[:8]}",
            },
        )

    if res.status_code not in (200, 201):
        mp_error = res.text
        logger.error("[MP] Erro ao criar preferência: status=%s body=%s", res.status_code, mp_error)
        try:
            mp_detail = res.json().get("message") or res.json().get("error") or mp_error
        except Exception:
            mp_detail = mp_error
        raise HTTPException(status_code=400, detail=f"Erro MP: {mp_detail}")

    data = res.json()
    checkout_url = data.get("init_point")  # URL de produção

    supabase.table("pedidos").update({
        "mp_payment_id": data.get("id"),
        "status_pagamento": "pendente",
    }).eq("id", pedido_id).execute()

    logger.info("[MP] Preferência criada para pedido %s: %s", pedido_id, checkout_url)
    return {"checkout_url": checkout_url, "preference_id": data.get("id")}


# ── Polling de status ──────────────────────────────────────────────────────────

@router.get("/status/{pedido_id}")
async def status_pagamento(pedido_id: str):
    """Frontend polla esse endpoint para saber se o pagamento foi aprovado."""
    res = supabase.table("pedidos").select(
        "status_pagamento, mp_payment_id, codigo_curto, status"
    ).eq("id", pedido_id).single().execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Pedido não encontrado.")
    return res.data


# ── OAuth 2.0 — Conectar Mercado Pago ────────────────────────────────────────

class MpConnectBody(BaseModel):
    code: str


@router.post("/mp-connect")
async def mp_connect(
    body: MpConnectBody,
    loja_id: str = Depends(get_current_loja_id),
):
    """
    Recebe o authorization code do OAuth do Mercado Pago,
    troca por access_token + refresh_token e salva na loja.
    """
    if not MP_CLIENT_ID or not MP_CLIENT_SECRET:
        logger.error("[MP OAuth] MP_CLIENT_ID ou MP_CLIENT_SECRET não configurados.")
        raise HTTPException(status_code=500, detail="Servidor mal configurado para OAuth MP.")

    redirect_uri = os.environ.get(
        "MP_REDIRECT_URI",
        f"{os.environ.get('FRONTEND_BASE_URL', 'https://monmenu.com.br')}/api/mp-callback",
    )

    async with httpx.AsyncClient(timeout=15) as client:
        res = await client.post(
            "https://api.mercadopago.com/oauth/token",
            json={
                "client_id": MP_CLIENT_ID,
                "client_secret": MP_CLIENT_SECRET,
                "grant_type": "authorization_code",
                "code": body.code,
                "redirect_uri": redirect_uri,
            },
            headers={"Content-Type": "application/json"},
        )

    if res.status_code != 200:
        logger.error("[MP OAuth] Erro ao trocar code: %s %s", res.status_code, res.text)
        raise HTTPException(status_code=400, detail="Falha ao conectar com Mercado Pago.")

    data = res.json()
    access_token = data.get("access_token")
    refresh_token = data.get("refresh_token")
    public_key = data.get("public_key")

    if not access_token:
        logger.error("[MP OAuth] Resposta sem access_token: %s", data)
        raise HTTPException(status_code=400, detail="Resposta inválida do Mercado Pago.")

    update_payload: dict = {"mp_access_token": access_token}
    if refresh_token:
        update_payload["mp_refresh_token"] = refresh_token
    if public_key:
        update_payload["mp_public_key"] = public_key

    supabase.table("lojas").update(update_payload).eq("id", loja_id).execute()

    logger.info("[MP OAuth] Loja %s conectada ao Mercado Pago com sucesso.", loja_id)
    return {"status": "conectado"}


@router.delete("/mp-connect")
async def mp_disconnect(loja_id: str = Depends(get_current_loja_id)):
    """Remove as credenciais do Mercado Pago da loja."""
    supabase.table("lojas").update({
        "mp_access_token": None,
        "mp_refresh_token": None,
        "mp_public_key": None,
    }).eq("id", loja_id).execute()

    logger.info("[MP OAuth] Loja %s desconectou Mercado Pago.", loja_id)
    return {"status": "desconectado"}
