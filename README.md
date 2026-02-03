# VAIChat -- Consenso Multi-IA Local

Aplicacion web que ejecuta modelos LLM locales en paralelo y genera respuestas por consenso. Todos los datos se procesan localmente.
<img width="2491" height="1319" alt="Screenshot from 2026-02-03 17-48-03" src="https://github.com/user-attachments/assets/e3088d86-b287-408e-b846-5cb7c61f608d" />

## Requisitos

- Python 3.10+
- Node.js 18+
- 8 GB RAM minimo (16+ recomendado)
- GPU NVIDIA opcional (mejora rendimiento)

## Instalacion

```bash
chmod +x install.sh && ./install.sh
```

Esto detecta el hardware, instala dependencias, configura Ollama y descarga modelos adecuados.

## Uso

```bash
./start.sh
```

Abre http://localhost:3000 en el navegador.

1. Selecciona 2+ modelos en el panel izquierdo.
2. Escribe una propuesta en el panel central.
3. Pulsa "Ejecutar Consenso".
4. Lee las respuestas individuales y la sintesis final.

## Estructura

```
vaichat/
├── backend/          # FastAPI + WebSockets
│   └── app/
│       ├── main.py
│       ├── routers/  # Endpoints: system, consensus, models
│       ├── services/ # Hardware, Ollama, consensus, DB
│       └── models/   # Pydantic schemas
├── frontend/         # React + Tailwind
│   └── src/
│       ├── components/  # SystemBar, ControlPanel, InteractionPanel, ResultPanel
│       ├── hooks/       # useWebSocket, useHardware
│       └── styles/
├── install.sh        # Instalador automatico
└── start.sh          # Lanzador
```

## Stack

- **Backend:** Python, FastAPI, WebSockets, SQLite
- **Frontend:** React, Tailwind CSS, Vite
- **Modelos:** Ollama (local)
- **Privacidad:** 100% local, sin datos enviados fuera
