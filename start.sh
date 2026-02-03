#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

log() { echo -e "${CYAN}[VAIChat]${NC} $1"; }
ok()  { echo -e "${GREEN}[✓]${NC} $1"; }
err() { echo -e "${RED}[✗]${NC} $1"; }

cleanup() {
    log "Deteniendo servicios..."
    [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null
    [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null
    exit 0
}
trap cleanup SIGINT SIGTERM

# ─── Ollama ───
if ! curl -s http://localhost:11434/api/tags &>/dev/null; then
    log "Iniciando Ollama..."
    if command -v ollama &>/dev/null; then
        ollama serve &>/dev/null &
        sleep 2
        ok "Ollama iniciado"
    else
        err "Ollama no encontrado. Ejecuta './install.sh' primero."
        exit 1
    fi
else
    ok "Ollama ya ejecutandose"
fi

# ─── Backend ───
log "Iniciando backend (FastAPI)..."
source backend/venv/bin/activate
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
cd "$SCRIPT_DIR"

sleep 2
if curl -s http://localhost:8000/api/health &>/dev/null; then
    ok "Backend listo en http://localhost:8000"
else
    log "Backend iniciando..."
fi

# ─── Frontend ───
log "Iniciando frontend (React)..."
cd frontend

# Load nvm if available
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

npm run dev &
FRONTEND_PID=$!
cd "$SCRIPT_DIR"

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║          VAIChat - Listo                 ║${NC}"
echo -e "${GREEN}║  Frontend: http://localhost:3000          ║${NC}"
echo -e "${GREEN}║  Backend:  http://localhost:8000          ║${NC}"
echo -e "${GREEN}║  Ctrl+C para detener                     ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════╝${NC}"
echo ""

wait
