from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, text

from ..database import get_db
from ..models import Asesor, Diputado, Registro

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/ranking-asesores")
def ranking_asesores(
    anio: Optional[int] = None,
    limit: int = 20,
    db: Session = Depends(get_db),
):
    query = (
        db.query(
            Asesor.id,
            Asesor.nombre_normalizado,
            func.max(Registro.sueldo).label("sueldo_max"),
            func.avg(Registro.sueldo).label("sueldo_promedio"),
        )
        .join(Registro, Registro.asesor_id == Asesor.id)
    )
    if anio:
        query = query.filter(Registro.anio == anio)

    results = (
        query.group_by(Asesor.id, Asesor.nombre_normalizado)
        .order_by(func.max(Registro.sueldo).desc())
        .limit(limit)
        .all()
    )

    return [
        {
            "id": r.id,
            "nombre": r.nombre_normalizado,
            "sueldo_max": r.sueldo_max,
            "sueldo_promedio": int(r.sueldo_promedio) if r.sueldo_promedio else None,
        }
        for r in results
    ]


@router.get("/ranking-diputados")
def ranking_diputados(
    anio: Optional[int] = None,
    limit: int = 20,
    db: Session = Depends(get_db),
):
    query = (
        db.query(
            Diputado.id,
            Diputado.nombre_normalizado,
            Diputado.distrito,
            func.sum(Registro.sueldo).label("gasto_total"),
            func.count(func.distinct(Registro.asesor_id)).label("total_asesores"),
        )
        .join(Registro, Registro.diputado_id == Diputado.id)
    )
    if anio:
        query = query.filter(Registro.anio == anio)

    results = (
        query.group_by(Diputado.id, Diputado.nombre_normalizado, Diputado.distrito)
        .order_by(func.sum(Registro.sueldo).desc())
        .limit(limit)
        .all()
    )

    return [
        {
            "id": r.id,
            "nombre": r.nombre_normalizado,
            "distrito": r.distrito,
            "gasto_total": r.gasto_total,
            "total_asesores": r.total_asesores,
        }
        for r in results
    ]


@router.get("/ranking-aumento")
def ranking_aumento(limit: int = 20, db: Session = Depends(get_db)):
    """
    Asesores with the highest salary increase percentage.
    Compares first valid salary to last valid salary across their entire history.
    Requires at least 3 months of records and a minimum starting salary to filter noise.
    """
    # Get first and last salary per asesor using a subquery approach
    sql = text("""
        WITH first_salary AS (
            SELECT DISTINCT ON (asesor_id)
                asesor_id,
                sueldo AS sueldo_inicial,
                anio * 100 + mes AS periodo_inicial
            FROM registros
            WHERE sueldo IS NOT NULL AND sueldo > 100000
            ORDER BY asesor_id, anio ASC, mes ASC
        ),
        last_salary AS (
            SELECT DISTINCT ON (asesor_id)
                asesor_id,
                sueldo AS sueldo_final,
                anio * 100 + mes AS periodo_final
            FROM registros
            WHERE sueldo IS NOT NULL AND sueldo > 100000
            ORDER BY asesor_id, anio DESC, mes DESC
        ),
        counts AS (
            SELECT asesor_id, COUNT(*) AS total_meses
            FROM registros
            WHERE sueldo IS NOT NULL AND sueldo > 0
            GROUP BY asesor_id
        )
        SELECT
            a.id,
            a.nombre_normalizado,
            f.sueldo_inicial,
            l.sueldo_final,
            f.periodo_inicial,
            l.periodo_final,
            c.total_meses,
            ROUND(((l.sueldo_final - f.sueldo_inicial)::numeric / f.sueldo_inicial) * 100, 1) AS aumento_pct
        FROM asesores a
        JOIN first_salary f ON f.asesor_id = a.id
        JOIN last_salary l ON l.asesor_id = a.id
        JOIN counts c ON c.asesor_id = a.id
        WHERE
            l.periodo_final > f.periodo_inicial   -- must have different first/last period
            AND c.total_meses >= 3                -- at least 3 months
            AND l.sueldo_final > f.sueldo_inicial -- only increases
        ORDER BY aumento_pct DESC
        LIMIT :limit
    """)

    rows = db.execute(sql, {"limit": limit}).fetchall()

    def decode_periodo(p: int) -> str:
        anio, mes = divmod(p, 100)
        meses = ["", "Ene", "Feb", "Mar", "Abr", "May", "Jun",
                 "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
        return f"{meses[mes]} {anio}"

    return [
        {
            "id": r.id,
            "nombre": r.nombre_normalizado,
            "sueldo_inicial": r.sueldo_inicial,
            "sueldo_final": r.sueldo_final,
            "periodo_inicial": decode_periodo(r.periodo_inicial),
            "periodo_final": decode_periodo(r.periodo_final),
            "total_meses": r.total_meses,
            "aumento_pct": float(r.aumento_pct),
        }
        for r in rows
    ]
