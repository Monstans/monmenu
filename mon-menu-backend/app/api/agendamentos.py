# app/api/agendamentos.py
"""
Endpoint público para consulta de slots de agendamento disponíveis.
Usado pelo checkout de lojas do tipo landing_page.
"""
import re
import logging
from datetime import datetime, date, timedelta, timezone
from fastapi import APIRouter, HTTPException, Query
from app.core.database import supabase_db as supabase

# Brasil: UTC-3
_BRASIL = timezone(timedelta(hours=-3))

router = APIRouter()
logger = logging.getLogger(__name__)

# Statuses que consomem vaga no slot (pedidos cancelados/recusados não bloqueiam)
_STATUS_ATIVOS = {"PENDENTE", "PREPARANDO", "ENTREGA", "NA_RUA", "CONCLUIDO"}


def _hora_str_para_minutos(s: str) -> int | None:
    """
    Converte 'HH:MM', 'HHh', 'HHhMM' para minutos desde meia-noite.
    Retorna None se não conseguir parsear.
    """
    s = s.strip()
    m = re.match(r'^(\d{1,2}):(\d{2})$', s)
    if m:
        return int(m.group(1)) * 60 + int(m.group(2))
    m = re.match(r'^(\d{1,2})h(\d{2})?', s)
    if m:
        return int(m.group(1)) * 60 + int(m.group(2) or 0)
    return None


def _slot_bloqueado_por_antecedencia(
    slot_valor: str,
    scheduling_mode: str,
    scheduling_config: object,
    min_advance_hours: int,
    data_agendamento: date,
) -> bool:
    """
    Retorna True se o slot está bloqueado por antecedência mínima.
    Só aplica restrição se a data for hoje (Brasil).
    """
    if min_advance_hours <= 0:
        return False

    agora_brasil = datetime.now(_BRASIL)
    hoje_brasil  = agora_brasil.date()

    if data_agendamento != hoje_brasil:
        return False  # Datas futuras: sem restrição de horário

    # Minutos atuais + antecedência mínima
    cutoff = agora_brasil.hour * 60 + agora_brasil.minute + min_advance_hours * 60

    if scheduling_mode == "hourly":
        slot_min = _hora_str_para_minutos(slot_valor)
        if slot_min is None:
            return False
        return slot_min < cutoff

    if scheduling_mode == "period" and isinstance(scheduling_config, list):
        for periodo in scheduling_config:
            if not isinstance(periodo, dict):
                continue
            if periodo.get("valor") != slot_valor:
                continue
            # Tenta parsear o início do horário, ex: "08h–12h" → 8*60
            horario_str = periodo.get("horario", "")
            inicio_str  = horario_str.split("–")[0].split("às")[0].split("-")[0]
            slot_min    = _hora_str_para_minutos(inicio_str)
            if slot_min is None:
                return False
            return slot_min < cutoff

    return False


def _gerar_slots_period(config: list) -> list[dict]:
    """
    Retorna lista de slots a partir de config de períodos.
    config: [{"valor": "manha", "label": "Manhã", "horario": "08h–12h"}, ...]
    """
    slots = []
    for periodo in config:
        if not isinstance(periodo, dict):
            continue
        slots.append({
            "valor":   periodo.get("valor", ""),
            "label":   periodo.get("label", ""),
            "horario": periodo.get("horario", ""),
        })
    return slots


def _gerar_slots_hourly(config: dict) -> list[dict]:
    """
    Gera slots de hora em hora (ou conforme intervalo) entre hora_min e hora_max.
    config: {"hora_min": "08:00", "hora_max": "18:00", "intervalo_minutos": 60}
    """
    try:
        hora_min = datetime.strptime(config["hora_min"], "%H:%M")
        hora_max = datetime.strptime(config["hora_max"], "%H:%M")
        intervalo = int(config.get("intervalo_minutos", 60))
    except (KeyError, ValueError) as exc:
        logger.warning("scheduling_config inválido para modo hourly: %s", exc)
        return []

    slots = []
    atual = hora_min
    while atual < hora_max:
        label = atual.strftime("%H:%M")
        slots.append({"valor": label, "label": label, "horario": label})
        atual += timedelta(minutes=intervalo)
    return slots


@router.get("/slots/{loja_id}")
async def listar_slots_disponiveis(
    loja_id: str,
    data: str = Query(..., description="Data no formato YYYY-MM-DD"),
):
    """
    Retorna os slots de agendamento para uma data específica,
    indicando quantas vagas restam em cada um.
    Endpoint público — sem autenticação necessária.
    """
    # Validar formato da data
    try:
        data_obj = date.fromisoformat(data)
    except ValueError:
        raise HTTPException(status_code=400, detail="Formato de data inválido. Use YYYY-MM-DD.")

    # Não permitir datas no passado
    if data_obj < date.today():
        raise HTTPException(status_code=400, detail="Não é possível agendar para datas passadas.")

    # Buscar config da loja
    try:
        res_loja = (
            supabase.table("lojas")
            .select("store_layout_type, scheduling_mode, scheduling_config, max_orders_per_slot, scheduling_min_advance_hours, ativo")
            .eq("id", loja_id)
            .single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Loja não encontrada.")

    loja = res_loja.data
    if not loja or not loja.get("ativo"):
        raise HTTPException(status_code=404, detail="Loja não encontrada.")

    if loja.get("store_layout_type") != "landing_page":
        raise HTTPException(
            status_code=400,
            detail="Esta loja não usa o sistema de agendamentos.",
        )

    scheduling_mode       = loja.get("scheduling_mode")
    scheduling_config     = loja.get("scheduling_config")
    max_por_slot          = int(loja.get("max_orders_per_slot") or 5)
    min_advance_hours     = int(loja.get("scheduling_min_advance_hours") or 0)

    if not scheduling_mode or not scheduling_config:
        raise HTTPException(status_code=400, detail="Agendamento não configurado para esta loja.")

    # Gerar slots possíveis conforme modo
    if scheduling_mode == "period":
        if not isinstance(scheduling_config, list):
            raise HTTPException(status_code=400, detail="Configuração de períodos inválida.")
        slots = _gerar_slots_period(scheduling_config)
    elif scheduling_mode == "hourly":
        if not isinstance(scheduling_config, dict):
            raise HTTPException(status_code=400, detail="Configuração de horários inválida.")
        slots = _gerar_slots_hourly(scheduling_config)
    else:
        raise HTTPException(status_code=400, detail="Modo de agendamento desconhecido.")

    if not slots:
        return []

    # Contar pedidos ativos por slot nessa data
    try:
        res_pedidos = (
            supabase.table("pedidos")
            .select("agendamento_slot, status")
            .eq("loja_id", loja_id)
            .eq("agendamento_data", data)
            .execute()
        )
        pedidos_do_dia = res_pedidos.data or []
    except Exception:
        logger.error("Erro ao buscar pedidos para slots.", exc_info=True)
        pedidos_do_dia = []

    # Montar contagem por slot (apenas status que ocupam vaga)
    contagem: dict[str, int] = {}
    for pedido in pedidos_do_dia:
        if pedido.get("status") in _STATUS_ATIVOS:
            slot_val = pedido.get("agendamento_slot", "")
            contagem[slot_val] = contagem.get(slot_val, 0) + 1

    # Montar resposta
    resultado = []
    for slot in slots:
        usados     = contagem.get(slot["valor"], 0)
        vagas      = max(0, max_por_slot - usados)
        bloqueado  = _slot_bloqueado_por_antecedencia(
            slot["valor"], scheduling_mode, scheduling_config,
            min_advance_hours, data_obj,
        )
        disponivel = vagas > 0 and not bloqueado
        resultado.append({
            "valor":           slot["valor"],
            "label":           slot["label"],
            "horario":         slot["horario"],
            "vagas_restantes": vagas if not bloqueado else 0,
            "disponivel":      disponivel,
        })

    return resultado
