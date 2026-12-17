"""STARK-HOLO backend configuration — environment variables."""

from __future__ import annotations

import os
from pathlib import Path
from typing import List, Optional

#: Base directory (parent of backend/)
BASE_DIR: Path = Path(__file__).resolve().parent.parent

#: Frontend directory
FRONTEND_DIR: Path = BASE_DIR / "frontend"

#: Data directory
DATA_DIR: Path = BASE_DIR / "data"

#: Projects subdirectory
PROJECTS_DIR: Path = DATA_DIR / "projects"

#: Logs directory
LOGS_DIR: Path = BASE_DIR / "logs"


class Settings:
    """Settings read from environment (or .env loaded by caller)."""
    
    #: API host (default localhost)
    HOST: str = os.getenv("HOST", "127.0.0.1")
    
    #: API port (default 8001 — 8000 is biobot3's port; both were colliding)
    PORT: int = int(os.getenv("PORT", "8001"))
    
    #: Gemini model name
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    
    #: Gemini API keys — loaded from .env by caller
    #: Auto-populated keys: GEMINI_API_KEY_01 through GEMINI_API_KEY_10
    #: Also accepts comma-separated GEMINI_API_KEYS
    GEMINI_API_KEYS: List[str] = []
    
    #: AI available flag
    AI_AVAILABLE: bool = False
    
    #: Number of keys configured
    KEY_COUNT: int = 0
    
    #: Masked key IDs for display (never raw key values)
    @classmethod
    def mask_all(cls) -> List[str]:
        if not cls.GEMINI_API_KEYS:
            return []
        return [
            (k[:6] + "*" * (len(k) - 12) + k[-4:]) if len(k) > 8 else (k[:2] + "*" * (len(k) - 2))
            for k in cls.GEMINI_API_KEYS
        ]
    
    #: Load .env file and populate GEMINI_API_KEYS
    #: Call once before first use, typically from main.py or run script.
    @classmethod
    def load_env(cls, env_path: Optional[str] = None) -> None:
        """Load .env file and discover Gemini keys."""
        if env_path is None:
            env_path = str(BASE_DIR / ".env")
        from dotenv import load_dotenv
        load_dotenv(env_path, override=True)
        
        # Discover keys
        keys: List[str] = []
        i = 1
        while True:
            k = os.getenv(f"GEMINI_API_KEY_{i:02d}")
            if k:
                keys.append(k)
            else:
                break
        comma = os.getenv("GEMINI_API_KEYS", "")
        if comma:
            keys.extend([k.strip() for k in comma.split(",") if k.strip()])
        
        cls.GEMINI_API_KEYS = keys
        cls.AI_AVAILABLE = len(keys) > 0
        cls.KEY_COUNT = len(keys)