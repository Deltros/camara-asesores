from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import engine, Base
from .routers import diputados, asesores, admin, dashboard

# Create all tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Camara Asesores API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(diputados.router)
app.include_router(asesores.router)
app.include_router(admin.router)
app.include_router(dashboard.router)


@app.get("/health")
def health():
    return {"status": "ok"}
