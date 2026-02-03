"""
Gestión de base de datos SQLite para VAIChat
Maneja todas las operaciones de persistencia de memoria
"""
import sqlite3
from datetime import datetime
from typing import List, Tuple, Optional
from config import DB_PATH


class Database:
    """Clase para gestionar todas las operaciones de base de datos"""
    
    def __init__(self, db_path: str = DB_PATH):
        """
        Inicializa la conexión a la base de datos
        
        Args:
            db_path: Ruta al archivo de base de datos SQLite
        """
        self.db_path = db_path
        self.init_db()
    
    def get_connection(self) -> sqlite3.Connection:
        """
        Crea y retorna una nueva conexión a la base de datos
        
        Returns:
            Conexión SQLite
        """
        return sqlite3.connect(self.db_path)
    
    def init_db(self) -> None:
        """Crea las tablas necesarias si no existen"""
        conn = self.get_connection()
        cursor = conn.cursor()
        
        # Tabla de memorias
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS memories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                content TEXT NOT NULL,
                summary TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_session (session_id)
            )
        ''')
        
        conn.commit()
        conn.close()
    
    # =========================================================================
    # OPERACIONES DE MEMORIA
    # =========================================================================
    
    def save_memory(self, session_id: str, content: str, summary: str) -> int:
        """
        Guarda una nueva memoria en la base de datos
        
        Args:
            session_id: ID de la sesión
            content: Contenido completo de la memoria
            summary: Resumen de la memoria
            
        Returns:
            ID de la memoria insertada
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO memories (session_id, content, summary)
            VALUES (?, ?, ?)
        ''', (session_id, content, summary))
        
        memory_id = cursor.lastrowid
        conn.commit()
        conn.close()
        
        return memory_id
    
    def get_memories(self, session_id: str) -> List[Tuple[int, str, str]]:
        """
        Obtiene todas las memorias de una sesión
        
        Args:
            session_id: ID de la sesión
            
        Returns:
            Lista de tuplas (id, summary, created_at)
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT id, summary, created_at 
            FROM memories
            WHERE session_id = ?
            ORDER BY created_at DESC
        ''', (session_id,))
        
        memories = cursor.fetchall()
        conn.close()
        
        return memories
    
    def get_memory_by_id(self, memory_id: int) -> Optional[Tuple[int, str, str, str, str]]:
        """
        Obtiene una memoria específica por ID
        
        Args:
            memory_id: ID de la memoria
            
        Returns:
            Tupla (id, session_id, content, summary, created_at) o None
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT id, session_id, content, summary, created_at
            FROM memories
            WHERE id = ?
        ''', (memory_id,))
        
        memory = cursor.fetchone()
        conn.close()
        
        return memory
    
    def delete_memory(self, memory_id: int) -> bool:
        """
        Elimina una memoria específica
        
        Args:
            memory_id: ID de la memoria a eliminar
            
        Returns:
            True si se eliminó correctamente
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('DELETE FROM memories WHERE id = ?', (memory_id,))
        
        rows_affected = cursor.rowcount
        conn.commit()
        conn.close()
        
        return rows_affected > 0
    
    def delete_all_memories(self, session_id: str) -> int:
        """
        Elimina todas las memorias de una sesión
        
        Args:
            session_id: ID de la sesión
            
        Returns:
            Número de memorias eliminadas
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('DELETE FROM memories WHERE session_id = ?', (session_id,))
        
        rows_affected = cursor.rowcount
        conn.commit()
        conn.close()
        
        return rows_affected
    
    def count_memories(self, session_id: str) -> int:
        """
        Cuenta el número de memorias de una sesión
        
        Args:
            session_id: ID de la sesión
            
        Returns:
            Número de memorias
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT COUNT(*) FROM memories WHERE session_id = ?
        ''', (session_id,))
        
        count = cursor.fetchone()[0]
        conn.close()
        
        return count
    
    def get_memory_context(self, session_id: str, limit: int = 5) -> str:
        """
        Genera un contexto con las últimas memorias para inicializar conversaciones
        
        Args:
            session_id: ID de la sesión
            limit: Número máximo de memorias a incluir
            
        Returns:
            String con el contexto de memorias
        """
        conn = self.get_connection()
        cursor = conn.cursor()
        
        cursor.execute('''
            SELECT summary FROM memories
            WHERE session_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        ''', (session_id, limit))
        
        memories = cursor.fetchall()
        conn.close()
        
        if not memories:
            return ""
        
        context = "Contexto de memorias anteriores:\n"
        for mem in reversed(memories):  # Invertir para orden cronológico
            context += f"• {mem[0]}\n"
        
        return context


# Instancia global de la base de datos
db = Database()