#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${CYAN}[VAIChat]${NC} $1"; }
ok()   { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; }

# ─── System checks ───
log "Detecting hardware..."

CPU_NAME=$(grep -m1 "model name" /proc/cpuinfo 2>/dev/null | cut -d: -f2 | xargs || echo "Unknown")
RAM_GB=$(free -g | awk '/Mem:/{print $2}')
log "CPU: $CPU_NAME"
log "RAM: ${RAM_GB} GB"

GPU_DETECTED=false
if command -v nvidia-smi &>/dev/null; then
    GPU_NAME=$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1 || echo "")
    VRAM=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits 2>/dev/null | head -1 || echo "0")
    if [ -n "$GPU_NAME" ]; then
        GPU_DETECTED=true
        ok "GPU: $GPU_NAME (${VRAM} MB VRAM)"
    fi
fi

if [ "$GPU_DETECTED" = false ]; then
    warn "No NVIDIA GPU detected. Models will run on CPU."
fi

# ─── Python environment ───
log "Setting up Python environment..."

if ! command -v python3 &>/dev/null; then
    err "Python 3 not found. Install python3 and try again."
    exit 1
fi

if [ ! -d "backend/venv" ]; then
    python3 -m venv backend/venv
    ok "Virtual environment created"
fi

source backend/venv/bin/activate
pip install -q --upgrade pip
pip install -q -r backend/requirements.txt
ok "Python dependencies installed"

# ─── Node.js / Frontend ───
log "Setting up frontend..."

if ! command -v node &>/dev/null; then
    warn "Node.js not found. Attempting install via nvm..."
    if [ ! -d "$HOME/.nvm" ]; then
        curl -so- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
        export NVM_DIR="$HOME/.nvm"
        [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    else
        export NVM_DIR="$HOME/.nvm"
        [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
    fi
    nvm install --lts
    nvm use --lts
fi

cd frontend
if [ ! -d "node_modules" ]; then
    npm install
fi
ok "Frontend dependencies installed"
cd "$SCRIPT_DIR"

# ─── Ollama ───
log "Checking Ollama..."

if ! command -v ollama &>/dev/null; then
    log "Installing Ollama..."
    curl -fsSL https://ollama.com/install.sh | sh
    ok "Ollama installed"
else
    ok "Ollama already installed"
fi

# Start Ollama if not running
if ! curl -s http://localhost:11434/api/tags &>/dev/null; then
    log "Starting Ollama service..."
    ollama serve &>/dev/null &
    sleep 3
fi

# ─── Pull recommended models based on hardware ───
log "Pulling recommended models..."

pull_model() {
    local model=$1
    if ollama list 2>/dev/null | grep -q "^$model"; then
        ok "$model already available"
    else
        log "Pulling $model..."
        ollama pull "$model" && ok "$model ready" || warn "Failed to pull $model"
    fi
}

# Always pull at least 2 small models for consensus
pull_model "qwen2.5:0.5b"
pull_model "qwen2.5:1.5b"

if [ "$RAM_GB" -ge 8 ] || [ "${VRAM:-0}" -ge 4000 ]; then
    pull_model "gemma2:2b"
fi

if [ "$RAM_GB" -ge 16 ] || [ "${VRAM:-0}" -ge 8000 ]; then
    pull_model "phi3:mini"
fi

# ─── Sound effects ───
log "Downloading sound effects..."

SOUNDS_DIR="frontend/public/sounds"
mkdir -p "$SOUNDS_DIR"

download_sound() {
    local url=$1
    local output=$2
    local trim_args=$3

    if [ -f "$SOUNDS_DIR/$output" ]; then
        ok "$output already exists"
        return
    fi

    # Need yt-dlp and ffmpeg
    if ! command -v yt-dlp &>/dev/null; then
        log "Installing yt-dlp..."
        pip install -q yt-dlp
    fi

    if ! command -v ffmpeg &>/dev/null; then
        warn "ffmpeg not found. Attempting install..."
        if command -v apt-get &>/dev/null; then
            sudo apt-get install -y -qq ffmpeg 2>/dev/null || true
        elif command -v dnf &>/dev/null; then
            sudo dnf install -y -q ffmpeg 2>/dev/null || true
        elif command -v pacman &>/dev/null; then
            sudo pacman -S --noconfirm ffmpeg 2>/dev/null || true
        fi
    fi

    if ! command -v ffmpeg &>/dev/null; then
        warn "ffmpeg not available. Skipping $output."
        return
    fi

    local tmpfile
    tmpfile=$(mktemp /tmp/vaichat_audio_XXXXXX)

    log "Downloading $output..."
    if yt-dlp -q -x --audio-format mp3 -o "$tmpfile.%(ext)s" "$url" 2>/dev/null; then
        local src
        src=$(ls "$tmpfile".* 2>/dev/null | head -1)
        if [ -n "$src" ] && [ -f "$src" ]; then
            if [ -n "$trim_args" ]; then
                ffmpeg -y -i "$src" $trim_args "$SOUNDS_DIR/$output" -loglevel error 2>/dev/null && ok "$output ready" || warn "Failed to trim $output"
            else
                mv "$src" "$SOUNDS_DIR/$output" && ok "$output ready"
            fi
        else
            warn "Download failed for $output"
        fi
    else
        warn "yt-dlp failed for $output"
    fi

    rm -f "$tmpfile"* 2>/dev/null
}

# Halo choir — first 9 seconds
download_sound "https://www.youtube.com/watch?v=7HKBFKmSFow" "halo_consensus.mp3" "-t 9 -c:a libmp3lame -q:a 2"

# Skyrim mission sound
download_sound "https://www.youtube.com/watch?v=hPYEsBwHPlM" "skyrim_kill.mp3" "-t 6 -c:a libmp3lame -q:a 2"

echo ""
ok "Installation complete!"
log "Run './start.sh' to launch VAIChat"
