import aiosqlite
import json
import os
from datetime import datetime
from app.models.schemas import ConsensusResult, ConsensusVote, KillEvent, HistoryEntry

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "vaichat.db")


async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS consensus_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                prompt TEXT NOT NULL,
                votes TEXT NOT NULL,
                common_ideas TEXT NOT NULL,
                contradictions TEXT NOT NULL,
                final_response TEXT NOT NULL,
                mode TEXT NOT NULL,
                model_count INTEGER NOT NULL,
                debate_rounds INTEGER DEFAULT 1,
                killed_models TEXT DEFAULT '[]',
                timestamp TEXT NOT NULL
            )
        """)
        # Safe migration for existing databases
        for col, default in [
            ("debate_rounds", "1"),
            ("killed_models", "'[]'"),
            ("debate_history", "'[]'"),
        ]:
            try:
                await db.execute(
                    f"ALTER TABLE consensus_history ADD COLUMN {col} TEXT DEFAULT {default}"
                )
            except Exception:
                pass
        await db.commit()


async def save_consensus(result: ConsensusResult) -> int:
    timestamp = datetime.now().isoformat()
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            """INSERT INTO consensus_history
               (prompt, votes, common_ideas, contradictions, final_response, mode, model_count, debate_rounds, killed_models, debate_history, timestamp)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                result.prompt,
                json.dumps([v.model_dump() for v in result.votes]),
                json.dumps(result.common_ideas),
                json.dumps(result.contradictions),
                result.final_response,
                result.mode,
                len(result.votes),
                result.debate_rounds,
                json.dumps([km.model_dump() for km in result.killed_models]),
                json.dumps(result.debate_history),
                timestamp,
            ),
        )
        await db.commit()
        return cursor.lastrowid


async def get_history(limit: int = 50) -> list[HistoryEntry]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT id, prompt, final_response, model_count, mode, debate_rounds, timestamp FROM consensus_history ORDER BY id DESC LIMIT ?",
            (limit,),
        )
        rows = await cursor.fetchall()
        return [
            HistoryEntry(
                id=row["id"],
                prompt=row["prompt"],
                final_response=row["final_response"],
                model_count=row["model_count"],
                mode=row["mode"],
                debate_rounds=row["debate_rounds"] if row["debate_rounds"] else 1,
                timestamp=row["timestamp"],
            )
            for row in rows
        ]


async def delete_consensus(consensus_id: int) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            "DELETE FROM consensus_history WHERE id = ?", (consensus_id,)
        )
        await db.commit()
        return cursor.rowcount > 0


async def get_consensus_by_id(consensus_id: int) -> ConsensusResult | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM consensus_history WHERE id = ?", (consensus_id,)
        )
        row = await cursor.fetchone()
        if not row:
            return None

        votes = [ConsensusVote(**v) for v in json.loads(row["votes"])]
        killed = []
        try:
            killed = [KillEvent(**km) for km in json.loads(row["killed_models"] or "[]")]
        except Exception:
            pass

        debate_history = []
        try:
            debate_history = json.loads(row["debate_history"] or "[]")
        except Exception:
            pass

        return ConsensusResult(
            id=row["id"],
            prompt=row["prompt"],
            votes=votes,
            common_ideas=json.loads(row["common_ideas"]),
            contradictions=json.loads(row["contradictions"]),
            final_response=row["final_response"],
            mode=row["mode"],
            debate_rounds=row["debate_rounds"] if row["debate_rounds"] else 1,
            killed_models=killed,
            debate_history=debate_history,
            timestamp=row["timestamp"],
        )
