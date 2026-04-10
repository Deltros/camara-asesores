import re
import time
import threading
from datetime import datetime

import requests
from bs4 import BeautifulSoup
from sqlalchemy.orm import Session

from .models import Diputado, Asesor, Registro, ScrapeLog
from .normalizer import find_matching_entity, normalize_name

BASE_URL = "https://camara.cl/transparencia/personalapoyogral.aspx"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-CL,es;q=0.9,en;q=0.8",
    "Content-Type": "application/x-www-form-urlencoded",
    "Origin": "https://camara.cl",
    "Referer": BASE_URL,
}

MONTH_NAMES = {
    1: "Enero", 2: "Febrero", 3: "Marzo", 4: "Abril",
    5: "Mayo", 6: "Junio", 7: "Julio", 8: "Agosto",
    9: "Septiembre", 10: "Octubre", 11: "Noviembre", 12: "Diciembre",
}

# Shared scrape state (in-memory, reset on server restart)
scrape_state: dict = {
    "running": False,
    "progress": 0,
    "current": "Sin actividad",
    "total": 0,
    "done": 0,
    "errors": [],
    "completed": False,
    "started_at": None,
}
_scrape_lock = threading.Lock()


# ---------------------------------------------------------------------------
# HTTP helpers
# ---------------------------------------------------------------------------

def _get_viewstate(session: requests.Session) -> dict:
    """GET the page and extract ASP.NET hidden form fields."""
    resp = session.get(BASE_URL, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "lxml")

    def val(name: str) -> str:
        el = soup.find("input", {"name": name})
        return el["value"] if el else ""

    return {
        "__VIEWSTATE": val("__VIEWSTATE"),
        "__VIEWSTATEGENERATOR": val("__VIEWSTATEGENERATOR"),
        "__EVENTVALIDATION": val("__EVENTVALIDATION"),
    }


def scrape_month(session: requests.Session, year: int, month: int) -> list[dict]:
    """Scrape one month/year combination and return raw row dicts."""
    vs = _get_viewstate(session)
    payload = {
        **vs,
        "__EVENTTARGET": "ctl00$ctl00$ContentPlaceHolder1$ContentPlaceHolder1$ddlAno",
        "__EVENTARGUMENT": "",
        "ctl00$ctl00$ContentPlaceHolder1$ContentPlaceHolder1$ddlMes": str(month),
        "ctl00$ctl00$ContentPlaceHolder1$ContentPlaceHolder1$ddlAno": str(year),
    }
    resp = session.post(BASE_URL, data=payload, headers=HEADERS, timeout=30)
    resp.raise_for_status()
    resp.encoding = "utf-8"

    soup = BeautifulSoup(resp.text, "lxml")
    table = soup.find("table", {"id": "tabla"})
    if not table:
        return []

    rows = table.find_all("tr")
    if len(rows) < 2:
        return []

    # Detect column positions from header row
    header_cells = rows[0].find_all(["th", "td"])
    headers = [c.get_text(strip=True).lower() for c in header_cells]
    col = _detect_columns(headers)

    records = []
    for row in rows[1:]:
        cells = row.find_all("td")
        if not cells:
            continue

        def get(field: str) -> str | None:
            idx = col.get(field)
            if idx is not None and idx < len(cells):
                return cells[idx].get_text(strip=True) or None
            return None

        diputado_raw = get("diputado")
        asesor_raw = get("asesor")
        if not diputado_raw or not asesor_raw:
            continue

        records.append({
            "diputado": diputado_raw,
            "asesor": asesor_raw,
            "distrito": get("distrito"),
            "cargo": get("cargo"),
            "sueldo": _parse_sueldo(get("sueldo")),
            "fecha_inicio": get("fecha_inicio"),
            "tipo_contrato": get("tipo_contrato"),
            "anio": year,
            "mes": month,
        })

    return records


def _detect_columns(headers: list[str]) -> dict:
    """Map field names to column indices based on header text."""
    mapping = {
        "distrito": ["distrito"],
        "diputado": ["diputado", "parlamentario", "nombre diputado"],
        # "Nombre" is the actual header used by camara.cl — must come before generic "nombre"
        "asesor": ["nombre asesor", "nombre funcionario", "asesor", "funcionario", "nombre"],
        "cargo": ["cargo", "funcion", "función"],
        "sueldo": ["sueldo", "remuneracion", "remuneración", "monto", "honorario"],
        # "Inicio" is the actual header used by camara.cl
        "fecha_inicio": ["fecha inicio", "fecha_inicio", "inicio contrato", "inicio", "desde"],
        "tipo_contrato": ["tipo contrato", "tipo_contrato", "contrato", "tipo"],
    }
    col = {}
    for i, h in enumerate(headers):
        for field, keywords in mapping.items():
            if field not in col:
                for kw in keywords:
                    if kw in h:
                        col[field] = i
                        break
    return col


def _parse_sueldo(raw: str | None) -> int | None:
    if not raw:
        return None
    cleaned = re.sub(r"[^\d]", "", raw)
    return int(cleaned) if cleaned else None


# ---------------------------------------------------------------------------
# DB helpers
# ---------------------------------------------------------------------------

def _get_or_create_diputado(db: Session, nombre: str, distrito: str | None) -> Diputado:
    normalized = normalize_name(nombre)
    # Exact match first (fast path)
    entity = db.query(Diputado).filter(Diputado.nombre_normalizado == normalized).first()
    if entity:
        if nombre not in (entity.variantes or []):
            entity.variantes = list(entity.variantes or []) + [nombre]
        return entity

    # Fuzzy match
    all_names = [d.nombre_normalizado for d in db.query(Diputado.nombre_normalizado).all()]
    match = find_matching_entity(nombre, all_names)
    if match:
        entity = db.query(Diputado).filter(Diputado.nombre_normalizado == match).first()
        if nombre not in (entity.variantes or []):
            entity.variantes = list(entity.variantes or []) + [nombre]
        return entity

    # Create new
    entity = Diputado(nombre_normalizado=normalized, variantes=[nombre], distrito=distrito)
    db.add(entity)
    db.flush()
    return entity


def _get_or_create_asesor(db: Session, nombre: str) -> Asesor:
    normalized = normalize_name(nombre)
    entity = db.query(Asesor).filter(Asesor.nombre_normalizado == normalized).first()
    if entity:
        if nombre not in (entity.variantes or []):
            entity.variantes = list(entity.variantes or []) + [nombre]
        return entity

    all_names = [a.nombre_normalizado for a in db.query(Asesor.nombre_normalizado).all()]
    match = find_matching_entity(nombre, all_names)
    if match:
        entity = db.query(Asesor).filter(Asesor.nombre_normalizado == match).first()
        if nombre not in (entity.variantes or []):
            entity.variantes = list(entity.variantes or []) + [nombre]
        return entity

    entity = Asesor(nombre_normalizado=normalized, variantes=[nombre])
    db.add(entity)
    db.flush()
    return entity


def _save_records(db: Session, records: list[dict]) -> None:
    for r in records:
        diputado = _get_or_create_diputado(db, r["diputado"], r.get("distrito"))
        asesor = _get_or_create_asesor(db, r["asesor"])
        db.add(Registro(
            diputado_id=diputado.id,
            asesor_id=asesor.id,
            cargo=r.get("cargo"),
            sueldo=r.get("sueldo"),
            fecha_inicio=r.get("fecha_inicio"),
            anio=r["anio"],
            mes=r["mes"],
            tipo_contrato=r.get("tipo_contrato"),
            distrito=r.get("distrito"),
        ))
    db.commit()


# ---------------------------------------------------------------------------
# Main scrape runner (runs in background thread)
# ---------------------------------------------------------------------------

def run_full_scrape(SessionLocal) -> None:
    global scrape_state

    now = datetime.now()
    combinations = [
        (y, m)
        for y in range(2018, now.year + 1)
        for m in range(1, 13)
        if y < now.year or m <= now.month
    ]

    with _scrape_lock:
        scrape_state.update({
            "running": True,
            "progress": 0,
            "current": "Iniciando...",
            "total": len(combinations),
            "done": 0,
            "errors": [],
            "completed": False,
            "started_at": now.isoformat(),
        })

    http_session = requests.Session()
    db: Session = SessionLocal()

    try:
        for i, (year, month) in enumerate(combinations):
            label = f"{MONTH_NAMES[month]} {year}"
            scrape_state["current"] = f"Scrapeando {label}..."

            # Skip if already successfully scraped
            log = db.query(ScrapeLog).filter(
                ScrapeLog.anio == year, ScrapeLog.mes == month, ScrapeLog.status == "success"
            ).first()
            if log:
                scrape_state["done"] = i + 1
                scrape_state["progress"] = int(((i + 1) / len(combinations)) * 100)
                continue

            try:
                records = scrape_month(http_session, year, month)

                # Delete old records for this period before inserting
                db.query(Registro).filter(
                    Registro.anio == year, Registro.mes == month
                ).delete()
                db.flush()

                if records:
                    _save_records(db, records)

                # Upsert scrape log
                existing_log = db.query(ScrapeLog).filter(
                    ScrapeLog.anio == year, ScrapeLog.mes == month
                ).first()
                if existing_log:
                    existing_log.status = "success"
                    existing_log.records_count = len(records)
                    existing_log.error_message = None
                else:
                    db.add(ScrapeLog(anio=year, mes=month, status="success", records_count=len(records)))
                db.commit()

            except Exception as exc:
                db.rollback()
                err_msg = f"{label}: {exc}"
                scrape_state["errors"].append(err_msg)
                existing_log = db.query(ScrapeLog).filter(
                    ScrapeLog.anio == year, ScrapeLog.mes == month
                ).first()
                if existing_log:
                    existing_log.status = "error"
                    existing_log.error_message = str(exc)
                else:
                    db.add(ScrapeLog(anio=year, mes=month, status="error", error_message=str(exc)))
                db.commit()

            scrape_state["done"] = i + 1
            scrape_state["progress"] = int(((i + 1) / len(combinations)) * 100)
            time.sleep(0.8)  # Be polite to the server

    finally:
        db.close()
        scrape_state["running"] = False
        scrape_state["completed"] = True
        scrape_state["current"] = "Scraping completado"
