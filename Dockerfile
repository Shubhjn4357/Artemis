FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=7860 \
    HOME=/home/user \
    PATH="/home/user/.local/bin:$PATH"

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    curl \
    git \
    nodejs \
    npm \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    requests python-dotenv google-api-python-client google-auth-oauthlib \
    && (python -m playwright install chromium --with-deps || python -m playwright install chromium || true)

COPY --chown=user:user src ./src
COPY --chown=user:user utils ./utils
COPY --chown=user:user assets ./assets
COPY --chown=user:user scripts ./scripts

RUN mkdir -p /app/workspace /app/output /app/runs && chown -R user:user /app

USER user
EXPOSE 7860

CMD ["uvicorn", "src.web_studio.server:app", "--host", "0.0.0.0", "--port", "7860"]
