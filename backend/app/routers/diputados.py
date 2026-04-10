from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel

from ..database import get_db
from ..models import Diputado, Asesor, Registro

router = APIRouter(prefix="/api/diputados", tags=["diputados"])


class DiputadoOut(BaseModel):
    id: int
    nombre_normalizado: str
    variantes: list
    distrito: Optional[str] = None

    model_config = {"from_attributes": True}


@router.get("/", response_model=list[DiputadoOut])
def list_diputados(db: Session = Depends(get_db)):
    return db.query(Diputado).order_by(Diputado.nombre_normalizado).all()


@router.get("/{diputado_id}/asesores")
def get_asesores_by_diputado(diputado_id: int, db: Session = Depends(get_db)):
    diputado = db.query(Diputado).filter(Diputado.id == diputado_id).first()
    if not diputado:
        raise HTTPException(status_code=404, detail="Diputado no encontrado")

    results = (
        db.query(
            Asesor.id,
            Asesor.nombre_normalizado,
            func.max(Registro.sueldo).label("sueldo_max"),
            func.min(Registro.anio * 100 + Registro.mes).label("primer_periodo"),
            func.max(Registro.anio * 100 + Registro.mes).label("ultimo_periodo"),
            func.count(Registro.id).label("total_registros"),
        )
        .join(Registro, Registro.asesor_id == Asesor.id)
        .filter(Registro.diputado_id == diputado_id)
        .group_by(Asesor.id, Asesor.nombre_normalizado)
        .all()
    )

    asesores = []
    for r in results:
        primer_anio, primer_mes = divmod(r.primer_periodo, 100)
        ultimo_anio, ultimo_mes = divmod(r.ultimo_periodo, 100)

        # Most recent cargo
        cargo_row = (
            db.query(Registro.cargo)
            .filter(Registro.diputado_id == diputado_id, Registro.asesor_id == r.id)
            .order_by(Registro.anio.desc(), Registro.mes.desc())
            .first()
        )

        # First valid salary (for this diputado)
        first_row = (
            db.query(Registro.sueldo)
            .filter(
                Registro.diputado_id == diputado_id,
                Registro.asesor_id == r.id,
                Registro.sueldo > 0,
            )
            .order_by(Registro.anio.asc(), Registro.mes.asc())
            .first()
        )
        # Last valid salary (for this diputado)
        last_row = (
            db.query(Registro.sueldo)
            .filter(
                Registro.diputado_id == diputado_id,
                Registro.asesor_id == r.id,
                Registro.sueldo > 0,
            )
            .order_by(Registro.anio.desc(), Registro.mes.desc())
            .first()
        )

        aumento_pct = None
        if (
            first_row and last_row
            and first_row.sueldo and last_row.sueldo
            and first_row.sueldo != last_row.sueldo
            and r.total_registros >= 2
        ):
            aumento_pct = round(
                ((last_row.sueldo - first_row.sueldo) / first_row.sueldo) * 100, 1
            )

        asesores.append({
            "id": r.id,
            "nombre": r.nombre_normalizado,
            "cargo": cargo_row.cargo if cargo_row else None,
            "sueldo_max": r.sueldo_max,
            "sueldo_inicial": first_row.sueldo if first_row else None,
            "sueldo_final": last_row.sueldo if last_row else None,
            "aumento_pct": aumento_pct,
            "primer_registro": f"{primer_mes:02d}/{primer_anio}",
            "ultimo_registro": f"{ultimo_mes:02d}/{ultimo_anio}",
            "total_registros": r.total_registros,
            "ultimo_periodo_raw": r.ultimo_periodo,  # used for sorting only
        })

    return {
        "diputado": {
            "id": diputado.id,
            "nombre": diputado.nombre_normalizado,
            "variantes": diputado.variantes or [],
            "distrito": diputado.distrito,
        },
        "asesores": sorted(asesores, key=lambda x: x["ultimo_periodo_raw"], reverse=True),
    }
