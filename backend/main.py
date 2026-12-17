"""STARK-HOLO backend API routes — REST + WebSocket endpoints."""
from __future__ import annotations

import os
import asyncio
import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import uvicorn

from .config import BASE_DIR, DATA_DIR, PROJECTS_DIR, LOGS_DIR

# Load environment variables from .env (if present)
from dotenv import load_dotenv
env_path = str(BASE_DIR / ".env")
if os.path.exists(env_path):
    load_dotenv(env_path, override=True)

# Create FastAPI app
app = FastAPI(title="STARK-HOLO Backend", version="0.1.0", description="Iron Man holographic workstation backend")

# ------------------------------------------------------------------
# Dependency: project database
# ------------------------------------------------------------------
from .storage.database import ProjectsDB
db = ProjectsDB(str(DATA_DIR / "app.db"))

# ------------------------------------------------------------------
# Shared state
# ------------------------------------------------------------------
class AppState:
    def __init__(self):
        self.active_model: Optional[Dict[str, Any]] = None
        self.selected_component: Optional[str] = None
        self.hovered_component: Optional[str] = None
        self.mode: str = "normal"
        self.holo_color: str = "cyan"
        self.explode_amount: float = 0.0
        self.compare_model_b: Optional[str] = None
        self.projects_db = db
        self.intent_processor: Optional[Any] = None
        self.ws_connections: Set[Any] = set()
        self.ai_latency_ms: float = 0.0
        self.last_ai_say: str = ""

state = AppState()

# ------------------------------------------------------------------
# WebSocket manager
# ------------------------------------------------------------------
@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: int):
    await websocket.accept()
    state.ws_connections.add(websocket)
    try:
        from .ai.key_pool import KeyPool
        key_pool = KeyPool(os.getenv("GEMINI_API_KEYS", "").split(",") if os.getenv("GEMINI_API_KEYS") else [])
        from .ai.intent_engine import IntentProcessor
        state.intent_processor = IntentProcessor(key_pool)
        
        boot_status = {"done": False, "ai": True, "vision": True, "voice": True, "3d": True, "gesture": True, "scene": True}
        await websocket.send_json({"type": "boot:status", "data": boot_status})
        
        await websocket.send_json({
            "type": "init",
            "context": {
                "active_model": state.active_model,
                "components": state.active_model.get("components", []) if state.active_model else [],
                "selected": state.selected_component,
                "hovered": state.hovered_component,
                "mode": state.mode,
                "holo_color": state.holo_color,
            }
        })
        
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
                if state.intent_processor:
                    await state.intent_processor.process(msg.get("text", ""), force_fallback=False)
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "reason": "invalid JSON"})
            except Exception as e:
                print(f"WS error for {client_id}: {e}")
    except WebSocketDisconnect:
        state.ws_connections.discard(websocket)
    except Exception as e:
        print(f"WS error for {client_id}: {e}")

# ------------------------------------------------------------------
# REST: system health
# ------------------------------------------------------------------
@app.get("/api/system/health")
async def system_health():
    healthy = state.intent_processor.keys.healthy_keys() if state.intent_processor else []
    return {
        "ok": True,
        "version": "0.1.0",
        "ai": {
            "available": True,
            "model": "gemini-2.5-flash",
            "keys_configured": len(os.getenv("GEMINI_API_KEYS", "").split(",")) if os.getenv("GEMINI_API_KEYS") else 0,
            "keys_healthy": len(healthy),
        },
        "uptime_s": time.time() - getattr(app, "_start_time", time.time()),
    }

@app.get("/api/system/keys")
async def system_keys():
    keys_str = os.getenv("GEMINI_API_KEYS", "")
    keys = [k.strip() for k in keys_str.split(",") if k.strip()] if keys_str else []
    return {"masked_keys": [k[:6] + "*" * (len(k) - 12) + k[-4:] if len(k) > 8 else k[:2] + "*" * (len(k) - 2) for k in keys], "count": len(keys)}

@app.get("/api/presets")
async def list_presets():
    presets_path = os.path.join(BASE_DIR, "presets", "presets.json")
    if os.path.exists(presets_path):
        with open(presets_path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {
        "version": 1,
        "categories": [
            {"id": "ironman", "name": "IRON MAN", "entries": [
                {"id": "mark_1", "name": "MARK I", "builder": "humanoid_armor"},
                {"id": "mark_50", "name": "MARK 50", "builder": "humanoid_armor"},
                {"id": "mark_85", "name": "MARK 85", "builder": "humanoid_armor"},
            ]},
            {"id": "spiderman", "name": "SPIDER-MAN", "entries": [
                {"id": "classic", "name": "Classic", "builder": "humanoid_armor"},
                {"id": "iron_spider", "name": "Iron Spider", "builder": "humanoid_armor"},
            ]},
            {"id": "avengers", "name": "AVENGERS", "entries": [
                {"id": "captain_america", "name": "Captain America", "builder": "shield"},
                {"id": "thor", "name": "Thor", "builder": "hammer"},
            ]},
        ]
    }

@app.post("/api/command")
async def execute_command(request: Request):
    body = await request.json()
    user_text = body.get("text", "")
    context = body.get("context", {})
    start = time.time()
    proc = state.intent_processor
    if proc is None:
        return JSONResponse({"commands": [], "say": "AI not initialized", "latency_ms": 0}, status_code=503)
    commands, say, latency = await proc.process(user_text, force_fallback=False)
    latency_ms = (time.time() - start) * 1000
    for cmd in commands:
        action = cmd.get("action", "")
        params = cmd.get("params", {})
        target = cmd.get("target", "active_model")
        if action == "ROTATE":
            pass
        elif action == "EXPLODE":
            state.explode_amount = max(0.0, min(1.0, params.get("amount", 1.0)))
        elif action == "SET_MODE":
            mode = params.get("mode", "normal")
            if mode in ("normal", "wireframe", "xray", "technical", "blueprint", "component"):
                state.mode = mode
        elif action == "CHANGE_HOLOGRAM":
            color = params.get("color", "cyan")
            state.holo_color = color
        elif action == "ZOOM":
            pass
        elif action == "SELECT":
            state.selected_component = params.get("target", "")
        elif action == "DESELECT":
            state.selected_component = None
        elif action == "RESET_VIEW":
            state.explode_amount = 0.0
            state.mode = "normal"
            state.selected_component = None
            state.hovered_component = None
            state.compare_model_b = None
        elif action == "SAY":
            state.last_ai_say = params.get("text", "")
    end_request = (time.time() - start) * 1000
    return {
        "commands": commands,
        "say": say,
        "latency_ms": latency,
        "context_updated": {
            "active_model": state.active_model,
            "selected": state.selected_component,
            "mode": state.mode,
            "holo_color": state.holo_color,
        }
    }

@app.post("/api/generate")
async def generate_design(request: Request):
    body = await request.json()
    prompt = body.get("prompt", "")
    existing = body.get("existing_spec")
    from .ai.gemini_client import IntentEngine
    from .ai.key_pool import KeyPool
    key_pool = KeyPool(os.getenv("GEMINI_API_KEYS", "").split(",") if os.getenv("GEMINI_API_KEYS") else [])
    gen = IntentEngine(key_pool)
    spec, latency = await gen.generate_design_spec(prompt, existing)
    return {"ok": bool(spec), "spec": spec, "latency_ms": latency}

@app.post("/api/explain")
async def explain_design(request: Request):
    body = await request.json()
    target = body.get("target_component")
    from .ai.gemini_client import IntentEngine
    from .ai.key_pool import KeyPool
    key_pool = KeyPool(os.getenv("GEMINI_API_KEYS", "").split(",") if os.getenv("GEMINI_API_KEYS") else [])
    gen = IntentEngine(key_pool)
    spec, latency = await gen.explain_model(state.active_model or {}, target_component=target)
    return {"ok": bool(spec), "spec": spec, "latency_ms": latency}

@app.get("/api/projects")
async def list_projects():
    return {"projects": db.list()}

@app.post("/api/projects")
async def create_project(request: Request):
    body = await request.json()
    name = body.get("name", "untitled")
    data = body.get("data", {})
    db.save(name, data)
    return {"ok": True, "name": name}

@app.get("/api/projects/{name}")
async def get_project(request: Request, name: str):
    data = db.load(name)
    if data is None:
        return JSONResponse({"ok": False, "error": "Project not found"}, status_code=404)
    return {"ok": True, "data": data}

@app.delete("/api/projects/{name}")
async def delete_project(request: Request, name: str):
    ok = db.delete(name)
    return {"ok": ok}

@app.post("/api/projects/{name}/versions")
async def save_version(request: Request, name: str):
    body = await request.json()
    label = body.get("label", f"v{db.version_count(name)}")
    data = body.get("data", {})
    db.save_version(name, label, data)
    return {"ok": True, "label": label}

@app.get("/api/projects/{name}/versions")
async def list_versions(request: Request, name: str):
    return {"versions": db.list_versions(name)}

@app.post("/api/projects/{name}/versions/{vid}/restore")
async def restore_version(request: Request, name: str, vid: str):
    data = db.restore_version(name, vid)
    if data is None:
        return JSONResponse({"ok": False, "error": "Version not found"}, status_code=404)
    state.active_model = data
    return {"ok": True, "data": data}

# ------------------------------------------------------------------
# Frontend: serve static files from frontend/ directory
# This MUST be after all API routes so /api/* takes priority
# ------------------------------------------------------------------
from fastapi.responses import FileResponse

FRONTEND_DIR = str(BASE_DIR / "frontend")

@app.get("/{file_path:path}")
async def serve_frontend(file_path: str):
    """Serve frontend files. Falls back to index.html for SPA routing."""
    import os as _os
    full_path = _os.path.join(FRONTEND_DIR, file_path)
    if file_path and _os.path.isfile(full_path):
        return FileResponse(full_path)
    # Serve index.html for unknown paths (SPA)
    index = _os.path.join(FRONTEND_DIR, "index.html")
    if _os.path.isfile(index):
        return FileResponse(index)
    return JSONResponse({"error": "Frontend not found"}, status_code=404)

app._start_time = time.time()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001, log_level="info")