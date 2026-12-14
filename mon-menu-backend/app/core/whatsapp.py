# app/core/whatsapp.py
import logging
import urllib.parse
import httpx

logger = logging.getLogger(__name__)


def gerar_link_whatsapp(telefone: str, mensagem: str) -> str:
    """Gera um link wa.me para abertura manual via WhatsApp Web."""
    numero_limpo = telefone.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
    if not numero_limpo.startswith("55"):
        numero_limpo = "55" + numero_limpo
    texto_encoded = urllib.parse.quote(mensagem)
    return f"https://wa.me/{numero_limpo}?text={texto_encoded}"


MENSAGENS_STATUS = {
    "PREPARANDO":       "Oba! Seu pedido *{codigo}* foi aceito e já está sendo preparado! Aguarde as próximas atualizações.",
    "NA_RUA":           "Boa notícia! O entregador está saindo com seu pedido *{codigo}*. Em breve estará na sua porta! 🛵",
    "ENTREGA_RETIRADA": "Seu pedido *{codigo}* está pronto para retirada! Pode vir buscar quando quiser. 🎉",
    "CONCLUIDO":        "Pedido *{codigo}* entregue! Obrigado pela preferência. Esperamos te ver em breve! 😊",
    "RECUSADO":         "Infelizmente seu pedido *{codigo}* não pôde ser atendido. Entre em contato com a loja para mais detalhes.",
}


def montar_disparo(
    telefone: str,
    codigo_curto: str,
    novo_status: str,
    nome_loja: str = "Mon Menu",
    tipo_entrega: str = "DELIVERY",
) -> dict:
    """
    Retorna dict com link wa.me e mensagem formatada para o status informado.
    Para ENTREGA, diferencia a mensagem pelo tipo_entrega.
    """
    chave = novo_status
    if novo_status == "ENTREGA":
        # DELIVERY: food is ready/waiting courier — no WA yet (fires on NA_RUA)
        # RETIRADA: food ready for pickup — WA fires now
        chave = "ENTREGA_RETIRADA" if tipo_entrega == "RETIRADA" else None

    template = MENSAGENS_STATUS.get(chave) if chave else None
    if not template:
        return {"link": None, "mensagem": None}

    mensagem = f"*{nome_loja}*\n\n" + template.format(codigo=codigo_curto)
    link = gerar_link_whatsapp(telefone, mensagem)
    return {"link": link, "mensagem": mensagem}


async def enviar_whatsapp_business(
    phone_number_id: str,
    access_token: str,
    telefone_destino: str,
    mensagem: str,
) -> bool:
    """
    Envia mensagem de texto via WhatsApp Business Cloud API (Meta).
    Retorna True se enviado com sucesso, False caso contrário.

    Para obter as credenciais:
    1. Acesse business.facebook.com → WhatsApp → API Setup
    2. Copie o Phone Number ID e gere um Access Token permanente
    """
    # Normaliza o número para formato internacional sem + nem espaços
    numero = telefone_destino.replace(" ", "").replace("-", "").replace("(", "").replace(")", "").replace("+", "")
    if not numero.startswith("55"):
        numero = "55" + numero

    url = f"https://graph.facebook.com/v19.0/{phone_number_id}/messages"
    payload = {
        "messaging_product": "whatsapp",
        "to": numero,
        "type": "text",
        "text": {"preview_url": False, "body": mensagem},
    }
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(url, json=payload, headers=headers)
            if res.status_code == 200:
                logger.info(f"WhatsApp Business: mensagem enviada para {numero[:5]}***")
                return True
            else:
                logger.warning(f"WhatsApp Business erro {res.status_code}: {res.text[:200]}")
                return False
    except Exception as e:
        logger.error(f"WhatsApp Business exceção: {e}")
        return False
