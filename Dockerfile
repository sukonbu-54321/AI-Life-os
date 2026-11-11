# ==============================================================================
# AI Life-OS Backend Dockerfile (Multi-Stage Build for AWS ECS Fargate / Docker)
# Python Version: 3.11-slim (Matches CI & Production Runtime)
# ==============================================================================

# --- Stage 1: Dependency Builder ---
FROM python:3.11-slim AS builder

WORKDIR /build

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --upgrade pip && \
    pip install --no-cache-dir --prefix=/install -r requirements.txt

# --- Stage 2: Production Runtime ---
FROM python:3.11-slim AS runner

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

# Copy pre-built Python packages from builder stage
COPY --from=builder /install /usr/local

# Copy Backend application source code (including database.py & models.py for auto-DDL bootstrap)
COPY backend/ .

# Ensure upload directory exists with proper permissions
RUN mkdir -p /app/static/uploads

EXPOSE 8000

# Container-level health check targeting FastAPI /healthz endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')" || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
