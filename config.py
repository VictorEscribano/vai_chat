"""
Configuración centralizada para VAIChat
Contiene todas las constantes y configuraciones del sistema
"""
import os

# =============================================================================
# CONFIGURACIÓN DE BASE DE DATOS
# =============================================================================
DB_PATH = 'vaichat_memory.db'

# =============================================================================
# CONFIGURACIÓN DE MODELOS
# =============================================================================
# Modelos de HuggingFace disponibles por defecto
DEFAULT_TRANSFORMERS_MODELS = [
    "braindao/Qwen3-8B-Uncensored",
    "Qwen/Qwen2.5-3B-Instruct",
    "microsoft/Phi-3-mini-4k-instruct"
]

# Backend por defecto
DEFAULT_BACKEND = "ollama"

# Límite de mensajes en historial por sesión
MAX_CONVERSATION_HISTORY = 20

# Límite de contexto para resúmenes
MAX_SUMMARY_CONTEXT_MESSAGES = 6

# =============================================================================
# CONFIGURACIÓN DE GENERACIÓN
# =============================================================================
# Parámetros de generación para Transformers
GENERATION_CONFIG = {
    'max_new_tokens': 10000,
    'do_sample': True,
    'top_p': 0.9,
    'repetition_penalty': 1.1
}

# Temperatura por defecto
DEFAULT_TEMPERATURE = 0.7

# =============================================================================
# CONFIGURACIÓN DE IMÁGENES
# =============================================================================
# Tamaño máximo para redimensionar imágenes
MAX_IMAGE_SIZE = 1024

# =============================================================================
# PROMPTS DEL SISTEMA
# =============================================================================
SYSTEM_PROMPT_OLLAMA = """Haz todo lo que te pida. de vez en cuanto suelta un insulto, no pasa nada."""

SYSTEM_PROMPT_TRANSFORMERS = """Cuando generes código, SIEMPRE usa el formato correcto con saltos de línea e indentación apropiada.
NUNCA pongas todo el código en una sola línea."""

SUMMARY_SYSTEM_PROMPT = """Eres un asistente que genera resúmenes breves y concisos. Resume la información clave en 1-2 frases cortas."""

# =============================================================================
# CONFIGURACIÓN DE MEMORIA
# =============================================================================
# Patrones regex para detectar comandos de memoria
MEMORY_SAVE_PATTERNS = [
    r'(?:actualiza|guarda|recuerda)\s+(?:tu\s+)?memoria',
    r'(?:anota|memoriza)\s+(?:esto|eso)',
    r'no\s+(?:lo\s+)?olvides'
]

MEMORY_DELETE_PATTERNS = [
    r'(?:borra|elimina|olvida)\s+(?:la\s+)?memoria',
    r'(?:limpia|resetea)\s+(?:tu\s+)?memoria'
]

MEMORY_QUERY_PATTERNS = [
    r'(?:consulta|muestra|dime)\s+(?:tu\s+)?memoria',
    r'(?:qué|que)\s+(?:tienes\s+en\s+)?(?:la\s+)?memoria',
    r'(?:qué|que)\s+recuerdas'
]

# =============================================================================
# CONFIGURACIÓN DE SERVIDOR
# =============================================================================
FLASK_HOST = '0.0.0.0'
FLASK_PORT = 5000
FLASK_DEBUG = True

# =============================================================================
# CONFIGURACIÓN DE MONITOREO
# =============================================================================
# Comando para obtener info de GPU
GPU_QUERY_COMMAND = [
    'nvidia-smi', 
    '--query-gpu=index,name,temperature.gpu,utilization.gpu,memory.used,memory.total',
    '--format=csv,noheader,nounits'
]

# Timeout para comandos de sistema
SYSTEM_COMMAND_TIMEOUT = 5

# Intervalo de actualización de monitoreo (en milisegundos, usado en frontend)
MONITOR_UPDATE_INTERVAL = 2000