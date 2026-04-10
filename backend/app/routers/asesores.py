from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models import Asesor, Registro, Diputado

router = APIRouter(prefix="/api/asesores", tags=["asesores"])


@router.get("/")
def list_asesores(db: Session = Depends(get_db)):
    results = (
        db.query(
            Asesor.id,
            Asesor.nombre_normalizado,
            func.count(Registro.id).label("total_registros"),
            func.max(Registro.sueldo).label("sueldo_max"),
        )
        .join(Registro, Registro.asesor_id == Asesor.id, isouter=True)
        .group_by(Asesor.id, Asesor.nombre_normalizado)
        .order_by(Asesor.nombre_normalizado)
        .all()
    )
    return [
        {
            "id": r.id,
            "nombre": r.nombre_normalizado,
            "total_registros": r.total_registros or 0,
            "sueldo_max": r.sueldo_max,
        }
        for r in results
    ]

MONTH_NAMES = {
    1: "Ene", 2: "Feb", 3: "Mar", 4: "Abr", 5: "May", 6: "Jun",
    7: "Jul", 8: "Ago", 9: "Sep", 10: "Oct", 11: "Nov", 12: "Dic",
}


@router.get("/{asesor_id}/historial")
def get_historial(
    asesor_id: int,
    diputado_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    asesor = db.query(Asesor).filter(Asesor.id == asesor_id).first()
    if not asesor:
        raise HTTPException(status_code=404, detail="Asesor no encontrado")

    query = db.query(Registro).filter(Registro.asesor_id == asesor_id)
    if diputado_id:
        query = query.filter(Registro.diputado_id == diputado_id)
    records = query.order_by(Registro.anio, Registro.mes).all()

    historial = []
    for r in records:
        diputado = db.query(Diputado).filter(Diputado.id == r.diputado_id).first()
        historial.append({
            "anio": r.anio,
            "mes": r.mes,
            "mes_nombre": MONTH_NAMES[r.mes],
            "periodo": f"{MONTH_NAMES[r.mes]} {r.anio}",
            "sueldo": r.sueldo,
            "cargo": r.cargo,
            "tipo_contrato": r.tipo_contrato,
            "diputado_id": r.diputado_id,
            "diputado": diputado.nombre_normalizado if diputado else None,
        })

    return {
        "asesor": {
            "id": asesor.id,
            "nombre": asesor.nombre_normalizado,
            "variantes": asesor.variantes or [],
        },
        "historial": historial,
    }
