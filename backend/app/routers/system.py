from fastapi import APIRouter
from app.services.hardware import detect_hardware, recommend_models
from app.services.ollama import check_ollama, list_local_models

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/hardware")
async def get_hardware():
    hw = detect_hardware()
    return hw.model_dump()


@router.get("/models/recommended")
async def get_recommended_models():
    hw = detect_hardware()
    return recommend_models(hw)


@router.get("/models/local")
async def get_local_models():
    return {"models": await list_local_models()}


@router.get("/ollama/status")
async def ollama_status():
    running = await check_ollama()
    return {"running": running}
