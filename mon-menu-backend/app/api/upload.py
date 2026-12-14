# app/api/upload.py
import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from app.core.database import supabase_db as supabase
from app.core.security import require_lojista_or_admin

router = APIRouter()
logger = logging.getLogger(__name__)

# Allowlist: only real image types accepted
_ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_ALLOWED_EXT  = {"jpg", "jpeg", "png", "webp", "gif"}
# Ajustado para 5MB para bater com a mensagem de erro
_MAX_BYTES     = 5 * 1024 * 1024   # 5 MB




# AJUSTE DA GUERRA DAS BARRAS: De "/" para ""
@router.post("")
async def fazer_upload_imagem(
    file: UploadFile = File(...),
    _=Depends(require_lojista_or_admin),   # aceita admin ou lojista
):
    # Validate MIME type from Content-Type header
    if file.content_type not in _ALLOWED_MIME:
        raise HTTPException(
            status_code=415,
            detail=f"Tipo de arquivo não permitido. Use: {', '.join(sorted(_ALLOWED_MIME))}.",
        )

    # Validate file extension
    raw_ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if raw_ext not in _ALLOWED_EXT:
        raise HTTPException(
            status_code=415,
            detail="Extensão de arquivo não permitida.",
        )

    file_bytes = await file.read()

    # Enforce size limit
    if len(file_bytes) > _MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Arquivo muito grande. Tamanho máximo: 5 MB.",
        )

    try:
        nome_unico = f"{uuid.uuid4()}.{raw_ext}"
        # A API do Supabase mudou sutilmente nas versões mais recentes
        # Em python, o upload direto de bytes geralmente requer apenas 'file'
        # e as opções de content-type são passadas separadamente
        res = supabase.storage.from_("imagens").upload(
            path=nome_unico,
            file=file_bytes,
            file_options={"content-type": file.content_type, "upsert": "false"},
        )
        
        # A URL pública costuma ser síncrona
        url_publica = supabase.storage.from_("imagens").get_public_url(nome_unico)
        
        if not url_publica:
            raise HTTPException(status_code=500, detail="Erro ao gerar URL pública.")
            
        return {"mensagem": "Upload concluído!", "url": url_publica}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erro no upload: {str(e)}", exc_info=True)
        raise HTTPException(status_code=400, detail="Erro no upload da imagem.")