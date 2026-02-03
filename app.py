"""
VAIChat - Aplicación Flask Principal
Punto de entrada de la aplicación
"""

from flask import Flask, render_template
from config.settings import Config
from api.chat_routes import chat_bp
from api.model_routes import model_bp
from api.memory_routes import memory_bp
from api.system_routes import system_bp
from database.db_manager import init_database

# Inicializar Flask
app = Flask(__name__)
app.config.from_object(Config)

# Inicializar base de datos
init_database()

# Registrar Blueprints (rutas modulares)
app.register_blueprint(chat_bp, url_prefix='/api')
app.register_blueprint(model_bp, url_prefix='/api')
app.register_blueprint(memory_bp, url_prefix='/api')
app.register_blueprint(system_bp, url_prefix='/api')


# Ruta principal
@app.route('/')
def index():
    """Renderiza la página principal"""
    return render_template('index.html')


# Manejo de errores
@app.errorhandler(404)
def not_found(error):
    return {'error': 'Endpoint no encontrado'}, 404


@app.errorhandler(500)
def internal_error(error):
    return {'error': 'Error interno del servidor'}, 500


if __name__ == '__main__':
    print("🚀 Servidor VAIChat iniciado")
    print(f"🌐 Accede en: http://localhost:{Config.PORT}")
    print(f"📦 Ollama disponible: {Config.OLLAMA_AVAILABLE}")
    print(f"🤗 Transformers disponible: {Config.TRANSFORMERS_AVAILABLE}")
    print(f"🎮 CUDA disponible: {Config.CUDA_AVAILABLE}")
    print(f"💾 Base de datos: {Config.DB_PATH}")
    
    app.run(
        debug=Config.DEBUG,
        host=Config.HOST,
        port=Config.PORT,
        threaded=True
    )