from supabase import create_client, Client
from app.core.config import settings

def get_supabase_client() -> Client:
    """
    Cria e retorna o cliente de conexão com o Supabase.
    Usa a chave SERVICE ROLE para ter permissões de Admin no backend.
    """
    if not settings.SUPABASE_URL or not getattr(settings, "SUPABASE_KEY", None):
        raise ValueError("ALERTA CRÍTICO: Chave SUPABASE_KEY não encontrada no ambiente!")
    
    # Conecta com poderes totais (ignora RLS e permite gerenciar usuários)
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

# Nossa conexão global e persistente
supabase_db = get_supabase_client()