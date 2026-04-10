import os
import secrets
import threading
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from sqlalchemy.orm import Session

from ..database import get_db, SessionLocal
from ..models import Diputado, Asesor, Registro, ScrapeLog
from ..scraper import scrape_state, run_full_scrape

router = APIRouter(prefix="/api/admin", tags=["admin"])
security = HTTPBasic()


def verify_admin(credentials: HTTPBasicCredentials = Depends(security)) -> str:
    admin_user = os.getenv("ADMIN_USER", "admin")
    admin_pass = os.getenv("ADMIN_PASSWORD", "admin1313")

    ok_user = secrets.compare_digest(credentials.username.encode(), admin_user.encode())
    ok_pass = secrets.compare_digest(credentials.password.encode(), admin_pass.encode())

    if not (ok_user and ok_pass):
        raise HTTPException(
            status_code=401,
            detail="Credenciales incorrectas",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username


@router.post("/scrape/start")
def start_scrape(_: str = Depends(verify_admin)):
    if scrape_state["running"]:
        raise HTTPException(status_code=409, detail="Scraping ya está en progreso")

    thread = threading.Thread(target=run_full_scrape, args=(SessionLocal,), daemon=True)
    thread.start()
    return {"message": "Scraping iniciado en segundo plano"}


@router.post("/scrape/reset")
def reset_scrape_log(db: Session = Depends(get_db), _: str = Depends(verify_admin)):
    """Clear all scrape_log entries and all scraped data so everything can be re-scraped."""
    if scrape_state["running"]:
        raise HTTPException(status_code=409, detail="No se puede resetear mientras hay un scraping en progreso")

    from ..models import Registro
    db.query(ScrapeLog).delete()
    db.query(Registro).delete()
    db.commit()

    scrape_state.update({
        "running": False, "progress": 0, "current": "Sin actividad",
        "total": 0, "done": 0, "errors": [], "completed": False, "started_at": None,
    })
    return {"message": "Log y datos reseteados. Puedes iniciar el scraping nuevamente."}


@router.get("/scrape/status")
def get_scrape_status(_: str = Depends(verify_admin)):
    return scrape_state


@router.get("/stats")
def get_stats(db: Session = Depends(get_db), _: str = Depends(verify_admin)):
    return {
        "diputados": db.query(Diputado).count(),
        "asesores": db.query(Asesor).count(),
        "registros": db.query(Registro).count(),
        "meses_scrapeados": db.query(ScrapeLog).filter(ScrapeLog.status == "success").count(),
        "errores_scrape": db.query(ScrapeLog).filter(ScrapeLog.status == "error").count(),
    }


@router.get("/normalizations")
def get_normalizations(db: Session = Depends(get_db), _: str = Depends(verify_admin)):
    """Return entities with more than one name variant (auto-grouped by fuzzy matching)."""
    diputados = [
        {"id": d.id, "nombre_normalizado": d.nombre_normalizado, "variantes": d.variantes}
        for d in db.query(Diputado).all()
        if len(d.variantes or []) > 1
    ]
    asesores = [
        {"id": a.id, "nombre_normalizado": a.nombre_normalizado, "variantes": a.variantes}
        for a in db.query(Asesor).all()
        if len(a.variantes or []) > 1
    ]
    return {"diputados": diputados, "asesores": asesores}
