"""STARK-HOLO project database using SQLite — lightweight, no external deps."""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path
from typing import Dict, List, Optional, Any


class ProjectsDB:
    """Simple SQLite-backed project storage for models, versions, and metadata."""

    def __init__(self, db_path: str):
        self.db_path = db_path
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self._conn.execute(
            "CREATE TABLE IF NOT EXISTS projects ("
            "id INTEGER PRIMARY KEY AUTOINCREMENT, "
            "name TEXT UNIQUE, "
            "data TEXT, "
            "created REAL, "
            "updated REAL)"
        )
        self._conn.execute(
            "CREATE TABLE IF NOT EXISTS versions ("
            "id INTEGER PRIMARY KEY AUTOINCREMENT, "
            "project_id INTEGER, "
            "label TEXT, "
            "data TEXT, "
            "created REAL, "
            "FOREIGN KEY (project_id) REFERENCES projects(id))"
        )
        self._conn.commit()

    # ---- Project CRUD ----
    def list(self) -> List[Dict[str, Any]]:
        cur = self._conn.execute("SELECT id, name, created FROM projects ORDER BY updated DESC")
        rows = cur.fetchall()
        return [{"id": r[0], "name": r[1], "created": r[2]} for r in rows]

    def save(self, name: str, data: Dict[str, Any]) -> Optional[int]:
        """Save or replace a project. Returns the project rowid, or None on failure."""
        try:
            now = time.time()
            self._conn.execute(
                "INSERT OR REPLACE INTO projects (name, data, created, updated) VALUES (?, ?, ?, ?)",
                (name, json.dumps(data), now, now)
            )
            self._conn.commit()
            # return the rowid; for OR REPLACE we can fetch
            cur = self._conn.execute("SELECT id FROM projects WHERE name=?", (name,))
            row = cur.fetchone()
            return row[0] if row else None
        except Exception as e:
            print(f"Failed to save project '{name}': {e}")
            return None

    def load(self, name: str) -> Optional[Dict[str, Any]]:
        cur = self._conn.execute("SELECT data FROM projects WHERE name=?", (name,))
        row = cur.fetchone()
        if row is None:
            return None
        try:
            return json.loads(row[0])
        except json.JSONDecodeError:
            return None

    def delete(self, name: str) -> bool:
        cur = self._conn.execute("DELETE FROM projects WHERE name=?", (name,))
        self._conn.commit()
        return cur.rowcount > 0

    # ---- Version CRUD ----
    def version_count(self, name: str) -> int:
        cur = self._conn.execute("SELECT COUNT(*) FROM versions WHERE project_id="
                                 " (SELECT id FROM projects WHERE name=?)", (name,))
        return cur.fetchone()[0]

    def save_version(self, name: str, label: str, data: Dict[str, Any]) -> Optional[int]:
        try:
            project_id = self._conn.execute(
                "SELECT id FROM projects WHERE name=?", (name,)
            ).fetchone()
            if project_id is None:
                return None
            pid = project_id[0]
            now = time.time()
            self._conn.execute(
                "INSERT INTO versions (project_id, label, data, created) VALUES (?, ?, ?, ?)",
                (pid, label, json.dumps(data), now)
            )
            self._conn.commit()
            # fetch the rowid
            cur = self._conn.execute(
                "SELECT id FROM versions WHERE project_id=? AND label=?",
                (pid, label)
            )
            row = cur.fetchone()
            return row[0] if row else None
        except Exception as e:
            print(f"Failed to save version '{label}': {e}")
            return None

    def list_versions(self, name: str) -> List[Dict[str, Any]]:
        cur = self._conn.execute(
            "SELECT id, label, created FROM versions WHERE project_id="
            " (SELECT id FROM projects WHERE name=?) ORDER BY created DESC",
            (name,)
        )
        rows = cur.fetchall()
        return [{"id": r[0], "label": r[1], "created": r[2]} for r in rows]

    def restore_version(self, name: str, vid: str) -> Optional[Dict[str, Any]]:
        # Find the version data by ID (we accept vid as string index)
        try:
            vid_int = int(vid)
        except ValueError:
            return None
        cur = self._conn.execute(
            "SELECT data FROM versions WHERE project_id="
            " (SELECT id FROM projects WHERE name=?) AND id=?",
            (name, vid_int)
        )
        row = cur.fetchone()
        if row is None:
            return None
        try:
            return json.loads(row[0])
        except json.JSONDecodeError:
            return None

    def close(self):
        try:
            self._conn.close()
        except Exception:
            pass