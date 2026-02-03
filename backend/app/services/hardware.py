import subprocess
import platform
import psutil
from app.models.schemas import HardwareInfo


def get_cpu_name() -> str:
    try:
        with open("/proc/cpuinfo", "r") as f:
            for line in f:
                if "model name" in line:
                    return line.split(":")[1].strip()
    except Exception:
        pass
    return platform.processor() or "Unknown CPU"


def get_gpu_info() -> dict:
    try:
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,temperature.gpu,utilization.gpu,memory.used,memory.total,driver_version",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if result.returncode == 0 and result.stdout.strip():
            parts = [p.strip() for p in result.stdout.strip().split(",")]
            if len(parts) >= 5:
                return {
                    "gpu_detected": True,
                    "gpu_name": parts[0],
                    "gpu_temp": int(parts[1]) if parts[1].isdigit() else None,
                    "gpu_utilization": int(parts[2]) if parts[2].isdigit() else None,
                    "vram_used_mb": int(parts[3]) if parts[3].isdigit() else None,
                    "vram_total_mb": int(parts[4]) if parts[4].isdigit() else None,
                    "cuda_version": get_cuda_version(),
                }
    except (FileNotFoundError, subprocess.TimeoutExpired):
        pass
    return {"gpu_detected": False}


def get_cuda_version() -> str | None:
    try:
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=driver_version", "--format=csv,noheader"],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    except Exception:
        pass
    try:
        result = subprocess.run(
            ["nvcc", "--version"], capture_output=True, text=True, timeout=5
        )
        if result.returncode == 0:
            for line in result.stdout.split("\n"):
                if "release" in line.lower():
                    return line.split("release")[-1].strip().rstrip(",")
    except Exception:
        pass
    return None


def detect_hardware() -> HardwareInfo:
    mem = psutil.virtual_memory()
    gpu = get_gpu_info()
    return HardwareInfo(
        cpu_name=get_cpu_name(),
        cpu_cores=psutil.cpu_count(logical=True) or 1,
        ram_total_gb=round(mem.total / (1024**3), 1),
        ram_available_gb=round(mem.available / (1024**3), 1),
        **gpu,
    )


def recommend_models(hw: HardwareInfo) -> list[dict]:
    models = []
    vram = hw.vram_total_mb or 0
    ram = hw.ram_total_gb

    # Always include small models
    models.append({
        "name": "qwen2.5:0.5b",
        "size_gb": 0.4,
        "ram_estimate_gb": 0.8,
        "vram_estimate_gb": 0.5,
        "tier": "light",
    })
    models.append({
        "name": "qwen2.5:1.5b",
        "size_gb": 1.0,
        "ram_estimate_gb": 1.5,
        "vram_estimate_gb": 1.2,
        "tier": "light",
    })

    if ram >= 8 or vram >= 4000:
        models.append({
            "name": "qwen2.5:3b",
            "size_gb": 2.0,
            "ram_estimate_gb": 3.0,
            "vram_estimate_gb": 2.5,
            "tier": "medium",
        })
        models.append({
            "name": "phi3:mini",
            "size_gb": 2.3,
            "ram_estimate_gb": 3.5,
            "vram_estimate_gb": 2.8,
            "tier": "medium",
        })
        models.append({
            "name": "gemma2:2b",
            "size_gb": 1.6,
            "ram_estimate_gb": 2.5,
            "vram_estimate_gb": 2.0,
            "tier": "medium",
        })

    if ram >= 16 or vram >= 8000:
        models.append({
            "name": "llama3.2:3b",
            "size_gb": 2.0,
            "ram_estimate_gb": 3.5,
            "vram_estimate_gb": 3.0,
            "tier": "medium",
        })
        models.append({
            "name": "qwen2.5:7b",
            "size_gb": 4.7,
            "ram_estimate_gb": 6.0,
            "vram_estimate_gb": 5.0,
            "tier": "heavy",
        })
        models.append({
            "name": "mistral:7b",
            "size_gb": 4.1,
            "ram_estimate_gb": 5.5,
            "vram_estimate_gb": 4.5,
            "tier": "heavy",
        })

    if ram >= 32 or vram >= 16000:
        models.append({
            "name": "llama3.1:8b",
            "size_gb": 4.7,
            "ram_estimate_gb": 6.5,
            "vram_estimate_gb": 5.5,
            "tier": "heavy",
        })
        models.append({
            "name": "qwen2.5:14b",
            "size_gb": 9.0,
            "ram_estimate_gb": 12.0,
            "vram_estimate_gb": 10.0,
            "tier": "ultra",
        })

    return models
