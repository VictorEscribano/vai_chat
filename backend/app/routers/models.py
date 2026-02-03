from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.ollama import pull_model, list_local_models
import json

router = APIRouter(prefix="/api/models", tags=["models"])


@router.websocket("/ws/pull")
async def pull_model_ws(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            model_name = data.get("model")
            if not model_name:
                await websocket.send_text(json.dumps({"type": "error", "error": "No model specified"}))
                continue

            await websocket.send_text(
                json.dumps({"type": "pull_start", "model": model_name})
            )
            async for status in pull_model(model_name):
                await websocket.send_text(
                    json.dumps({"type": "pull_progress", "model": model_name, "status": status})
                )
            await websocket.send_text(
                json.dumps({"type": "pull_done", "model": model_name})
            )
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_text(json.dumps({"type": "error", "error": str(e)}))
        except Exception:
            pass
