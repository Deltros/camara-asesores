# Asesores Cámara de Diputados

## Cómo iniciar el proyecto

### Primera vez

```bash
cd ~/Proyectos/CamilaFlores
docker compose up --build
```

Cuando veas `Application startup complete` en los logs, abre el navegador:

- **App:** http://localhost:3000
- **API:** http://localhost:8000

Luego ve a http://localhost:3000/admin, ingresa con `admin` / `admin1313` y presiona **"Iniciar scraping completo"**. Tarda entre 5 y 15 minutos.

---

### Desde la segunda vez

```bash
cd ~/Proyectos/CamilaFlores
docker compose up
```

Para correrlo en segundo plano (sin ver los logs):

```bash
docker compose up -d
```

---

### Comandos útiles

| Qué | Comando |
|-----|---------|
| Iniciar | `docker compose up` |
| Iniciar en background | `docker compose up -d` |
| Ver logs del backend | `docker compose logs -f backend` |
| Detener | `docker compose down` |
| Detener y borrar la BD | `docker compose down -v` |
| Rebuild tras cambios | `docker compose up --build` |

---

### Credenciales

| Qué | Valor |
|-----|-------|
| Admin usuario | `admin` |
| Admin contraseña | `admin1313` |
