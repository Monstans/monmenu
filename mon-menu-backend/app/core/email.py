# app/core/email.py
"""
Envio de e-mails transacionais via Gmail SMTP.
Usa smtplib + email da stdlib Python — zero dependências extras.

Setup (1 vez):
  1. Acesse: myaccount.google.com/apppasswords
     (precisa ter verificação em 2 etapas ativa na conta)
  2. Crie uma Senha de App: selecione "Email" → "Outro" → "MonMenu"
  3. Copie a senha de 16 caracteres gerada
  4. Adicione ao .env:
       GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
"""

import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

logger = logging.getLogger(__name__)

_GMAIL_HOST = "smtp.gmail.com"
_GMAIL_PORT = 587


# ── Template HTML ──────────────────────────────────────────────────────────────

def _html_boas_vindas(nome: str, plano: str) -> str:
    primeiro_nome = nome.strip().split()[0].capitalize()
    plano_label = {
        "MENSAL":    "Mensal",
        "SEMESTRAL": "Semestral",
        "ANUAL":     "Anual",
        "VITALICIO": "Vitalício",
    }.get(plano, plano.capitalize())

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#09090b;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:40px 24px;">

  <!-- Logo -->
  <div style="margin-bottom:36px;">
    <span style="font-size:24px;font-weight:900;color:#ffffff;letter-spacing:-1px;">
      Mon<span style="color:#a855f7;">Menu</span>
    </span>
  </div>

  <!-- Card principal -->
  <div style="background:#18181b;border:1px solid #27272a;border-radius:20px;padding:36px;margin-bottom:20px;">

    <div style="font-size:40px;margin-bottom:20px;line-height:1;">🎉</div>

    <h1 style="margin:0 0 10px;color:#ffffff;font-size:26px;font-weight:900;line-height:1.25;letter-spacing:-0.5px;">
      Obrigado pela confiança, {primeiro_nome}!
    </h1>

    <p style="margin:0 0 28px;color:#a1a1aa;font-size:15px;line-height:1.7;">
      Sua assinatura do plano
      <strong style="color:#a855f7;">{plano_label}</strong>
      foi confirmada com sucesso. Nossa equipe já recebeu o seu pedido
      e vai configurar tudo para você pessoalmente.
    </p>

    <!-- Caixa de próximos passos -->
    <div style="background:#09090b;border:1px solid #3f3f46;border-left:3px solid #a855f7;border-radius:12px;padding:22px;margin-bottom:28px;">
      <p style="margin:0 0 14px;color:#a855f7;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:1.5px;">
        ✅ O que fazer agora — responda este e-mail com:
      </p>
      <table style="border-collapse:collapse;width:100%;">
        <tr><td style="padding:6px 0;color:#e4e4e7;font-size:14px;line-height:1.5;">
          📋 <strong>Cardápio completo</strong> — nomes dos produtos e preços
        </td></tr>
        <tr><td style="padding:6px 0;color:#e4e4e7;font-size:14px;line-height:1.5;">
          📸 <strong>Fotos dos produtos</strong> — quanto melhor a foto, mais vende!
        </td></tr>
        <tr><td style="padding:6px 0;color:#e4e4e7;font-size:14px;line-height:1.5;">
          📱 <strong>@ do Instagram</strong> da sua loja (se tiver)
        </td></tr>
        <tr><td style="padding:6px 0;color:#e4e4e7;font-size:14px;line-height:1.5;">
          🎨 <strong>Cor predominante</strong> da sua marca (ex: vermelho, laranja, verde...)
        </td></tr>
        <tr><td style="padding:6px 0;color:#e4e4e7;font-size:14px;line-height:1.5;">
          🏪 <strong>Nome da loja</strong> como deve aparecer no cardápio
        </td></tr>
      </table>
    </div>

    <p style="margin:0;color:#a1a1aa;font-size:14px;line-height:1.7;">
      Assim que recebermos suas informações, nossa equipe monta o cardápio e
      te envia o link de acesso ao painel em até
      <strong style="color:#ffffff;">1–2 dias úteis</strong>.
      Qualquer dúvida, é só responder este e-mail. 🚀
    </p>
  </div>

  <!-- Card prazo -->
  <div style="background:#18181b;border:1px solid #27272a;border-radius:14px;padding:20px;margin-bottom:20px;">
    <p style="margin:0 0 6px;color:#71717a;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">
      ⏱ Prazo de ativação
    </p>
    <p style="margin:0;color:#a1a1aa;font-size:13px;line-height:1.6;">
      Nossa meta é ter sua loja no ar em <strong style="color:#ffffff;">até 2 dias úteis</strong>
      após receber todas as informações acima.
      Quanto mais completo o envio, mais rápido ficamos prontos!
    </p>
  </div>

  <!-- Footer -->
  <div style="text-align:center;padding-top:24px;border-top:1px solid #27272a;">
    <p style="margin:0 0 4px;color:#52525b;font-size:12px;line-height:1.6;">
      Você recebeu este e-mail porque adquiriu um plano <strong>MonMenu</strong>.
    </p>
    <p style="margin:0;color:#3f3f46;font-size:11px;">
      Mon<span style="color:#7c3aed;">Menu</span> · Cardápio digital sem comissão · © 2026
    </p>
  </div>

</div>
</body>
</html>"""


# ── Função pública ─────────────────────────────────────────────────────────────

def enviar_boas_vindas(email_cliente: str, nome: str, plano: str) -> bool:
    """
    Envia e-mail de boas-vindas + coleta de dados via Gmail SMTP.
    Síncrono — seguro para FastAPI BackgroundTasks.
    Retorna True se enviado; nunca levanta exceção.
    """
    gmail_user     = os.getenv("GMAIL_SAC_EMAIL", "")
    gmail_password = os.getenv("GMAIL_APP_PASSWORD", "")
    reply_to       = os.getenv("GMAIL_SAC_EMAIL", gmail_user)  # respostas vão para o admin

    if not gmail_user or not gmail_password:
        logger.warning(
            "[Email] GMAIL_SAC_EMAIL ou GMAIL_APP_PASSWORD ausente — "
            "e-mail de boas-vindas NÃO enviado para %s.",
            email_cliente,
        )
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"]  = "🎉 Bem-vindo ao MonMenu! Envie seu cardápio para ativarmos sua loja"
    msg["From"]     = f"MonMenu <{gmail_user}>"
    msg["To"]       = email_cliente
    msg["Reply-To"] = reply_to

    msg.attach(MIMEText(_html_boas_vindas(nome, plano), "html", "utf-8"))

    try:
        with smtplib.SMTP(_GMAIL_HOST, _GMAIL_PORT) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.login(gmail_user, gmail_password)
            smtp.sendmail(gmail_user, email_cliente, msg.as_string())

        logger.info("[Email] ✅ Boas-vindas enviado para %s (plano=%s)", email_cliente, plano)
        return True

    except smtplib.SMTPAuthenticationError:
        logger.error(
            "[Email] Falha de autenticação Gmail — verifique GMAIL_APP_PASSWORD no .env. "
            "Gere em: myaccount.google.com/apppasswords"
        )
        return False
    except Exception:
        logger.error("[Email] Falha ao enviar para %s.", email_cliente, exc_info=True)
        return False
