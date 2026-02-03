import httpx
import asyncio
import json
from typing import AsyncGenerator

import re

OLLAMA_BASE = "http://localhost:11434"
DEFAULT_TIMEOUT = 120.0


def _resolve_model_name(model: str) -> str:
    """Strip respawn version suffix like ' (v2)' to get the real Ollama model name."""
    return re.sub(r"\s*\(v\d+\)$", "", model)


async def check_ollama() -> bool:
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/tags")
            return r.status_code == 200
    except Exception:
        return False


async def list_local_models() -> list[str]:
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(f"{OLLAMA_BASE}/api/tags")
            if r.status_code == 200:
                data = r.json()
                return [m["name"] for m in data.get("models", [])]
    except Exception:
        pass
    return []


async def pull_model(model_name: str) -> AsyncGenerator[str, None]:
    async with httpx.AsyncClient(timeout=600) as client:
        async with client.stream(
            "POST",
            f"{OLLAMA_BASE}/api/pull",
            json={"name": model_name},
        ) as response:
            async for line in response.aiter_lines():
                if line.strip():
                    try:
                        data = json.loads(line)
                        status = data.get("status", "")
                        total = data.get("total", 0)
                        completed = data.get("completed", 0)
                        if total > 0:
                            pct = round(completed / total * 100, 1)
                            yield f"{status}: {pct}%"
                        else:
                            yield status
                    except json.JSONDecodeError:
                        yield line


async def generate_stream(
    model: str, prompt: str, context_size: int = 2048, timeout: float = DEFAULT_TIMEOUT
) -> AsyncGenerator[str, None]:
    real_model = _resolve_model_name(model)
    payload = {
        "model": real_model,
        "prompt": prompt,
        "stream": True,
        "options": {
            "num_ctx": context_size,
        },
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(timeout, connect=30)) as client:
            async with client.stream(
                "POST", f"{OLLAMA_BASE}/api/generate", json=payload
            ) as response:
                if response.status_code != 200:
                    yield f"[ERROR] Model {model} returned status {response.status_code}"
                    return
                async for line in response.aiter_lines():
                    if line.strip():
                        try:
                            data = json.loads(line)
                            token = data.get("response", "")
                            if token:
                                yield token
                            if data.get("done", False):
                                return
                        except json.JSONDecodeError:
                            continue
    except httpx.TimeoutException:
        yield f"\n[TIMEOUT] Model {model} exceeded {timeout}s limit"
    except httpx.ConnectError:
        yield f"\n[ERROR] Cannot connect to Ollama. Is it running?"
    except Exception as e:
        yield f"\n[ERROR] {model}: {str(e)}"


async def generate_full(
    model: str, prompt: str, context_size: int = 2048, timeout: float = DEFAULT_TIMEOUT
) -> str:
    tokens = []
    async for token in generate_stream(model, prompt, context_size, timeout):
        tokens.append(token)
    return "".join(tokens)
