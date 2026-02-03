from pydantic import BaseModel
from typing import Optional


class HardwareInfo(BaseModel):
    cpu_name: str
    cpu_cores: int
    ram_total_gb: float
    ram_available_gb: float
    gpu_detected: bool
    gpu_name: Optional[str] = None
    gpu_temp: Optional[int] = None
    gpu_utilization: Optional[int] = None
    vram_used_mb: Optional[int] = None
    vram_total_mb: Optional[int] = None
    cuda_version: Optional[str] = None


class ModelInfo(BaseModel):
    name: str
    size_gb: float
    active: bool = False
    status: str = "idle"
    ram_estimate_gb: float = 0
    vram_estimate_gb: float = 0


class ConversationMessage(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str


class ConsensusRequest(BaseModel):
    prompt: str
    models: list[str]
    mode: str = "fast"
    conversation_history: list[ConversationMessage] = []


class ConsensusVote(BaseModel):
    model: str
    response: str
    weight: float = 1.0
    status: str = "ok"
    agrees_with: list[str] = []
    disagrees_with: list[str] = []


class KillEvent(BaseModel):
    model: str
    reason: str
    replacement: Optional[str] = None
    round: int


class ConsensusResult(BaseModel):
    id: Optional[int] = None
    prompt: str
    votes: list[ConsensusVote]
    common_ideas: list[str]
    contradictions: list[str]
    final_response: str
    mode: str
    debate_rounds: int = 1
    killed_models: list[KillEvent] = []
    debate_history: list[dict] = []
    timestamp: Optional[str] = None


class HistoryEntry(BaseModel):
    id: int
    prompt: str
    final_response: str
    model_count: int
    mode: str
    debate_rounds: int = 1
    timestamp: str
