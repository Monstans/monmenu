"""
Centralized auth dependencies — Mon Menu HQ.

Lojista routes: use `get_current_loja_id` (validates Supabase JWT).
Admin routes:   use `require_admin` (validates Supabase JWT + Admin Email).
"""
import os
import logging
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, Security, Depends, status, Cookie, Header, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.database import supabase_db as supabase

# Configuração de Logs
logger = logging.getLogger(__name__)
security = HTTPBearer()

# ── Configurações de Token ─────────────────────────────────────────────────────
_ALGORITHM = "HS256"
_ADMIN_TOKEN_EXPIRE_HOURS = 24

def _admin_secret() -> str:
    secret = os.environ.get("ADMIN_SECRET", "")
    if not secret:
        # Erro crítico que impede o boot se alguém tentar gerar token HMAC
        raise RuntimeError("ADMIN_SECRET env var não está configurada.")
    return secret

# ── Seção Admin (Proteção do QG) ──────────────────────────────────────────────

def criar_token_admin() -> str:
    """Gera um JWT HS256 manual (fallback ou legado)."""
    payload = {
        "sub": "admin",
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=_ADMIN_TOKEN_EXPIRE_HOURS),
    }
    return jwt.encode(payload, _admin_secret(), algorithm=_ALGORITHM)

def _verificar_token_admin(token: str) -> bool:
    """Validação interna de token para o middleware e rotas duplas."""
    try:
        # Valida o token contra o banco do Supabase
        user_response = supabase.auth.get_user(token)
        user = user_response.user
        
        if not user:
            return False
            
        # Verifica se o e-mail do portador do token é o e-mail do Admin
        admin_email = os.environ.get("ADMIN_EMAIL")
        return user.email == admin_email
        
    except Exception as e:
        logger.error(f"Erro ao verificar token admin: {e}")
        return False

async def require_admin(auth: HTTPAuthorizationCredentials = Security(security)):
    """
    Dependência para rotas exclusivas do Admin (HQ).
    Valida via Header 'Authorization: Bearer <token>'
    """
    token = auth.credentials
    try:
        # Pergunta ao Supabase se o token é legítimo
        user_res = supabase.auth.get_user(token)
        user = user_res.user

        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, 
                detail="Sessão administrativa inválida."
            )

        # Validação de 'Crachá' (E-mail configurado no Render)
        admin_email = os.environ.get("ADMIN_EMAIL")
        if user.email != admin_email:
            logger.warning(f"Tentativa de acesso admin negada para: {user.email}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Acesso negado: privilégios insuficientes."
            )

        return user
    except Exception as e:
        logger.error(f"Falha na segurança admin: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Token de admin inválido ou expirado."
        )

# ── Seção Lojista (Painel da Loja) ─────────────────────────────────────────────

async def get_current_loja_id(
    authorization: Optional[str] = Header(None),
    monmenu_auth: Optional[str] = Cookie(None),
) -> str:
    """
    Valida o Lojista e retorna o ID da sua loja.
    """
    token: Optional[str] = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    elif monmenu_auth:
        token = monmenu_auth

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificação necessária.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_response = supabase.auth.get_user(token)
        user = user_response.user
        
        if not user or not user.email:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sessão do lojista expirada.",
            )

        # Busca a loja vinculada a este e-mail
        res = (
            supabase.table("lojas")
            .select("id")
            .eq("email_dono", user.email)
            .single()
            .execute()
        )
        
        if not res.data:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Nenhuma loja vinculada a este usuário.",
            )

        return res.data["id"]

    except Exception as e:
        logger.warning(f"Erro na validação do lojista: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas.",
        )

# ── Seção Híbrida (Acesso Geral) ─────────────────────────────────────────────

async def require_lojista_or_admin(
    monmenu_admin: Optional[str] = Cookie(None),
    authorization: Optional[str] = Header(None),
    monmenu_auth: Optional[str] = Cookie(None),
) -> Optional[str]:
    """
    Dependência Híbrida:
    - Se for Admin: retorna None (tem passe livre).
    - Se for Lojista: retorna o loja_id (filtramos os dados depois).
    """
    # Se houver um token de admin no cookie ou header
    admin_token = None
    if monmenu_admin:
        admin_token = monmenu_admin
    elif authorization and authorization.startswith("Bearer "):
        # Se for admin logado via Supabase, o token estará aqui também
        admin_token = authorization[7:]

    if admin_token and _verificar_token_admin(admin_token):
        return None  # É admin!

    # Se não for admin, tenta validar como lojista
    return await get_current_loja_id(authorization, monmenu_auth)