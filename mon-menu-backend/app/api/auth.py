# app/api/auth.py
import logging
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from supabase import create_client  # <-- IMPORTAÇÃO SALVADORA
from app.core.config import settings  # <-- IMPORTAÇÃO SALVADORA
from app.core.database import supabase_db as supabase
from app.core.limiter import limiter
from app.core.security import criar_token_admin, require_admin

logger = logging.getLogger(__name__)

router = APIRouter()

_COOKIE_MAX_AGE = 86400  # 24 h

class LoginRequest(BaseModel):
    email: str
    senha: str

class CriarLojista(BaseModel):
    nome_loja: str
    slug: str
    dominio: str
    email_dono: str
    senha_lojista: str
    whatsapp_dono: str
    cor_primaria: str = '#ea580c'
    logo_url: str | None = None
    banner_url: str | None = None
    store_layout_type: str = 'cardapio'  # 'cardapio' | 'landing_page' | 'vitrine_digital'
    vitrine_preset: str = 'minimal'  # 'minimal' | 'luxury' | 'feminine' | 'bold'
    cor_secundaria: str | None = None

# Função para garantir que a chave mestra nunca seja rebaixada
def _get_clean_admin_client():
    """Cria um cliente isolado para garantir o uso da chave service_role."""
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)


# ── Admin login ────────────────────────────────────────────────────────────────

@router.post("/admin-login")
@limiter.limit("5/minute")
async def admin_login(request: Request, credenciais: LoginRequest, response: Response):
    try:
        # Usa um cliente temporário para o login não amnésico!
        temp_client = _get_clean_admin_client()
        auth_response = temp_client.auth.sign_in_with_password({
            "email": credenciais.email,
            "password": credenciais.senha,
        })

        access_token = auth_response.session.access_token
        refresh_token = auth_response.session.refresh_token

        response.set_cookie(
            key="monmenu_admin",
            value=access_token,
            httponly=True,
            secure=True,
            samesite="none",
            max_age=_COOKIE_MAX_AGE,
            path="/",
        )

        logger.info("Login admin via Supabase bem-sucedido.")
        
        return {
            "mensagem": "Acesso liberado.", 
            "token": access_token,
            "refresh_token": refresh_token,
            "user": auth_response.user
        }

    except Exception as e:
        logger.warning(f"Tentativa de login admin falhou: {e}")
        raise HTTPException(status_code=401, detail="Credenciais inválidas no Supabase.")

# ── Lojista login ──────────────────────────────────────────────────────────────

@router.post("/login")
@limiter.limit("10/minute")
async def login_lojista(request: Request, credenciais: LoginRequest, response: Response):
    try:
        # Usa um cliente temporário
        temp_client = _get_clean_admin_client()
        auth_response = temp_client.auth.sign_in_with_password({
            "email": credenciais.email,
            "password": credenciais.senha,
        })

        token = auth_response.session.access_token

        res_loja = (
            temp_client.table("lojas")
            .select("id")
            .eq("email_dono", credenciais.email)
            .single()
            .execute()
        )
        if not res_loja.data:
            raise HTTPException(status_code=403, detail="Usuário sem loja vinculada.")

        loja_id = res_loja.data["id"]

        response.set_cookie(
            key="monmenu_auth",
            value=token,
            httponly=True,
            secure=True,
            samesite="none",
            max_age=_COOKIE_MAX_AGE,
            path="/",
        )

        logger.info("Login lojista bem-sucedido.")
        return {
            "mensagem": "Acesso Liberado!",
            "token": token,
            "loja_id": loja_id,
        }

    except HTTPException:
        raise
    except Exception:
        logger.warning("Falha no login lojista.")
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos.")


# ── Criar lojista (admin-only) ─────────────────────────────────────────────────

@router.post("/criar-lojista")
async def criar_lojista(dados: CriarLojista, _: None = Depends(require_admin)):
    """Cria usuário no Supabase Auth + loja no banco. Requer sessão de admin."""
    auth_user = None
    
    # Instancia o cliente com força máxima (service_role)
    admin_client = _get_clean_admin_client()
    
    try:
        # 1. Tenta criar o usuário no Auth
        try:
            auth_response = admin_client.auth.admin.create_user({
                "email": dados.email_dono,
                "password": dados.senha_lojista,
                "email_confirm": True,
            })
            auth_user = auth_response.user
        except Exception as e:
            error_msg = str(e)
            if "already exists" in error_msg.lower() or "already registered" in error_msg.lower():
                raise HTTPException(status_code=400, detail="Este e-mail já está cadastrado no sistema.")
            raise HTTPException(status_code=400, detail=f"Erro no Auth: {error_msg}")

        # 2. Tenta inserir a loja no Banco de Dados
        _valid_layout = {'cardapio', 'landing_page', 'vitrine_digital'}
        layout = dados.store_layout_type if dados.store_layout_type in _valid_layout else 'cardapio'
        _valid_preset = {'minimal', 'luxury', 'feminine', 'bold'}
        preset = dados.vitrine_preset if dados.vitrine_preset in _valid_preset else 'minimal'
        insert_data: dict = {
            "nome": dados.nome_loja,
            "slug": dados.slug,
            "dominio": dados.dominio,
            "email_dono": dados.email_dono,
            "whatsapp_dono": dados.whatsapp_dono,
            "cor_primaria": dados.cor_primaria,
            "store_layout_type": layout,
            "vitrine_preset": preset,
            "ativo": True,
        }
        if dados.cor_secundaria:
            insert_data["cor_secundaria"] = dados.cor_secundaria
        if dados.logo_url:
            insert_data["logo_url"] = dados.logo_url
        if dados.banner_url:
            insert_data["banner_url"] = dados.banner_url

        try:
            loja_response = admin_client.table("lojas").insert(insert_data).execute()
            loja_id = loja_response.data[0]["id"]
        except Exception as e:
            error_msg = str(e)
            # Proteção contra repetição de slug
            if "duplicate key" in error_msg.lower() or "unique constraint" in error_msg.lower():
                raise HTTPException(status_code=400, detail="Este slug ou domínio já está em uso por outra loja.")
            raise HTTPException(status_code=400, detail=f"Erro no Banco: {error_msg}")

        logger.info("Novo lojista criado: %s", dados.email_dono)
        return {
            "mensagem": "Lojista e loja criados com sucesso!",
            "loja_id": loja_id,
            "email": dados.email_dono,
        }

    except HTTPException:
        # Se deu erro no meio do caminho (ex: slug duplicado), limpa o usuário para não travar o e-mail
        if auth_user:
            try:
                admin_client.auth.admin.delete_user(auth_user.id)
            except Exception:
                pass
        raise
    except Exception as e:
        logger.error("Erro fatal ao criar lojista.", exc_info=True)
        if auth_user:
            try:
                admin_client.auth.admin.delete_user(auth_user.id)
            except Exception:
                pass
        raise HTTPException(status_code=400, detail="Erro interno ao criar lojista.")