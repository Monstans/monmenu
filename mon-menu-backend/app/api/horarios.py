# app/api/horarios.py
"""
CRUD de Horários de Funcionamento da Loja.

Cada loja pode ter até 7 registros (um por dia da semana, 0=segunda, 6=domingo).
"""
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator

from app.core.database import supabase_db as supabase
from app.core.security import get_current_loja_id

router = APIRouter()
logger = logging.getLogger(__name__)

DIAS_SEMANA = {0: "Segunda", 1: "Terça", 2: "Quarta", 3: "Quinta", 4: "Sexta", 5: "Sábado", 6: "Domingo"}


class HorarioDia(BaseModel):
    dia_semana: int  # 0-6
    hora_abertura: str  # "HH:MM"
    hora_fechamento: str  # "HH:MM"
    fechado: bool = False

    @field_validator("dia_semana")
    @classmethod
    def validar_dia(cls, v: int) -> int:
        if v < 0 or v > 6:
            raise ValueError("dia_semana deve ser entre 0 (segunda) e 6 (domingo).")
        return v

    @field_validator("hora_abertura", "hora_fechamento")
    @classmethod
    def validar_hora(cls, v: str) -> str:
        try:
            h, m = v.split(":")
            assert 0 <= int(h) <= 23 and 0 <= int(m) <= 59
        except Exception:
            raise ValueError("Hora deve estar no formato HH:MM (00:00 a 23:59).")
        return v


class HorariosBulk(BaseModel):
    horarios: List[HorarioDia]


# ── GET — Listar horários da loja ────────────────────────────────────────────

@router.get("/")
def listar_horarios(loja_id: str = Depends(get_current_loja_id)):
    res = supabase.table("horarios_funcionamento").select("*").eq(
        "loja_id", loja_id
    ).order("dia_semana").execute()
    return res.data or []


# ── GET público — Listar horários por loja_id (para cardápio do cliente) ─────

@router.get("/{loja_id}")
def listar_horarios_publico(loja_id: str):
    res = supabase.table("horarios_funcionamento").select(
        "dia_semana, hora_abertura, hora_fechamento, fechado"
    ).eq("loja_id", loja_id).order("dia_semana").execute()
    return res.data or []


# ── PUT — Salvar todos os horários (bulk upsert) ────────────────────────────

@router.put("/")
def salvar_horarios(
    body: HorariosBulk,
    loja_id: str = Depends(get_current_loja_id),
):
    """
    Recebe os 7 dias e faz upsert de todos.
    Frontend envia sempre os 7 dias — o backend substitui tudo.
    """
    try:
        # Deletar os existentes e inserir novos (simples e atômico)
        supabase.table("horarios_funcionamento").delete().eq("loja_id", loja_id).execute()

        registros = []
        for h in body.horarios:
            registros.append({
                "loja_id": loja_id,
                "dia_semana": h.dia_semana,
                "hora_abertura": h.hora_abertura,
                "hora_fechamento": h.hora_fechamento,
                "fechado": h.fechado,
            })

        if registros:
            supabase.table("horarios_funcionamento").insert(registros).execute()

        return {"status": "ok", "mensagem": "Horários salvos com sucesso!"}

    except HTTPException:
        raise
    except Exception:
        logger.error("Erro ao salvar horários.", exc_info=True)
        raise HTTPException(status_code=500, detail="Erro ao salvar horários.")


# ── Helper usado pelo pedidos.py para validar se loja está aberta ────────────

def verificar_loja_aberta(loja_id: str) -> tuple[bool, str]:
    """
    Retorna (aberta, motivo).
    Checa: 1) loja_aberta flag, 2) horarios_funcionamento do dia atual.
    """
    from datetime import datetime
    from zoneinfo import ZoneInfo

    BRT = ZoneInfo("America/Sao_Paulo")
    agora = datetime.now(BRT)
    # Python weekday: 0=Monday, 6=Sunday → nosso schema: 0=segunda, 6=domingo ✓
    dia_semana = agora.weekday()
    hora_atual = agora.strftime("%H:%M")

    # Buscar horário do dia
    res = supabase.table("horarios_funcionamento").select("*").eq(
        "loja_id", loja_id
    ).eq("dia_semana", dia_semana).maybe_single().execute()

    horario = res.data if res else None

    if not horario:
        # Sem horário cadastrado para esse dia = aberta (não restringe)
        return True, ""

    if horario["fechado"]:
        dia_nome = DIAS_SEMANA.get(dia_semana, "")
        return False, f"A loja está fechada às {dia_nome}s."

    h_abre = horario["hora_abertura"]
    h_fecha = horario["hora_fechamento"]

    if hora_atual < h_abre or hora_atual >= h_fecha:
        return False, f"A loja está fechada no momento. Horário: {h_abre} às {h_fecha}."

    return True, ""
