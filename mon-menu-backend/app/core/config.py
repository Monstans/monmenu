import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # --- 1. VARIÁVEIS OBRIGATÓRIAS (Devem estar no Dashboard do Render) ---
    SUPABASE_URL: str
    SUPABASE_KEY: str
    NEXT_PUBLIC_SUPABASE_ANON_KEY: str
    ADMIN_EMAIL: str
    ADMIN_PASSWORD: str
    ADMIN_SECRET: str
    
    # --- 2. VARIÁVEIS DE IDENTIFICAÇÃO (Com valores padrão para evitar erros) ---
    PROJECT_NAME: str = "Mon Menu"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "Sistema de Cardápio Digital White-label"
    API_V1_STR: str = "/api/v1"
    
    # --- 3. VARIÁVEIS OPCIONAIS (E-mail e etc) ---
    RESEND_API_KEY: str = ""
    GMAIL_SAC_EMAIL: str = ""
    GMAIL_APP_PASSWORD: str = ""

    class Config:
        case_sensitive = True

settings = Settings()