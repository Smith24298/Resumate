# Resumate backend — multi-stage production image.
#
# Stage 1 (builder): install Python dependencies into a venv with uv.
# Stage 2 (runtime): slim image with TeX Live for sandboxed PDF export, the
# dependency venv, a non-root user, and a healthcheck. No --reload, no Docker
# socket mount — PDFs compile locally with pdflatex under time/resource limits.

FROM python:3.14.10-slim AS builder

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON=/usr/local/bin/python3 \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_NO_CACHE=0

WORKDIR /app

# Pin uv via the official image so builds are reproducible.
COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /uvx /bin/

# Install dependencies (no dev tools, no --refresh) for layer caching.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

# Stage 2: runtime image.
FROM python:3.14.10-slim AS runtime

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# TeX Live for sandboxed PDF export (pdflatex, no shell escape). No Docker CLI
# and no docker socket are needed or installed.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        lmodern \
        texlive-latex-base \
        texlive-latex-extra \
        texlive-latex-recommended \
        texlive-fonts-recommended \
        texlive-fonts-extra \
    && rm -rf /var/lib/apt/lists/*

# Copy the dependency venv from the builder, then the project source.
COPY --from=builder /app/.venv /app/.venv
COPY pyproject.toml uv.lock ./
COPY . .

# Run migrations and the app as an unprivileged user.
RUN useradd --create-home --shell /bin/bash resumate \
    && chown -R resumate:resumate /app
USER resumate

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:5000/health', timeout=2)" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5000"]
