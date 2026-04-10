from sqlalchemy import Column, Integer, String, BigInteger, DateTime, JSON, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from .database import Base


class Diputado(Base):
    __tablename__ = "diputados"

    id = Column(Integer, primary_key=True, index=True)
    nombre_normalizado = Column(String, unique=True, index=True)
    variantes = Column(JSON, default=list)
    distrito = Column(String, nullable=True)

    registros = relationship("Registro", back_populates="diputado")


class Asesor(Base):
    __tablename__ = "asesores"

    id = Column(Integer, primary_key=True, index=True)
    nombre_normalizado = Column(String, unique=True, index=True)
    variantes = Column(JSON, default=list)

    registros = relationship("Registro", back_populates="asesor")


class Registro(Base):
    __tablename__ = "registros"

    id = Column(Integer, primary_key=True, index=True)
    diputado_id = Column(Integer, ForeignKey("diputados.id"), index=True)
    asesor_id = Column(Integer, ForeignKey("asesores.id"), index=True)
    cargo = Column(String, nullable=True)
    sueldo = Column(BigInteger, nullable=True)
    fecha_inicio = Column(String, nullable=True)
    anio = Column(Integer, index=True)
    mes = Column(Integer, index=True)
    tipo_contrato = Column(String, nullable=True)
    distrito = Column(String, nullable=True)

    diputado = relationship("Diputado", back_populates="registros")
    asesor = relationship("Asesor", back_populates="registros")


class ScrapeLog(Base):
    __tablename__ = "scrape_log"

    id = Column(Integer, primary_key=True, index=True)
    anio = Column(Integer)
    mes = Column(Integer)
    status = Column(String)  # 'success', 'error'
    records_count = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    scraped_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
