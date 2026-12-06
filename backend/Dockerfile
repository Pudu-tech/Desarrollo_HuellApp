# Python 3.12 coincide con la serie del entorno virtual del proyecto.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Conserva las versiones fijadas y permite reutilizar la capa de dependencias.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --system huellapp \
    && useradd --system --gid huellapp huellapp

# La configuración privada solo se entrega al iniciar el contenedor.
COPY app/ ./app/
USER huellapp
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
