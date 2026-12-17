"""STARK-HOLO whitelisted command registry — single source of truth for allowed actions."""
from __future__ import annotations

import json
from typing import Any, Dict, List, Literal, get_type_hints

# ── Registry storage ─────────────────────────────────────────────────────────

REGISTRY: Dict[str, Dict[str, Any]] = {}


# ── Public API ───────────────────────────────────────────────────────────────

def is_registered(action: str) -> bool:
    """Check whether an action name is in the whitelist."""
    return action in REGISTRY


def get(action: str) -> Dict[str, Any] | None:
    """Retrieve registry entry for an action name string."""
    return REGISTRY.get(action)


def validate(action: str, payload: Dict[str, Any]) -> tuple[bool, str | None]:
    """Validate a command payload against the registered schema for *action*.

    Returns (ok, error_reason). ok is True if payload passes validation.
    """
    entry = REGISTRY.get(action)
    if entry is None:
        return False, f"Unknown action: {action}"

    schema = entry.get("params_schema", {})
    for key, expected_type in schema.items():
        if key not in payload:
            continue  # optional keys allowed unless marked required
        if expected_type and not isinstance(payload[key], expected_type):
            return False, f"Param '{key}' expected {expected_type.__name__}, got {type(payload[key]).__name__}"

    # Run custom validator if present
    validator = entry.get("validator")
    if validator:
        ok, err = validator(payload)
        if not ok:
            return False, err

    return True, None


def list_actions() -> List[str]:
    """Return all registered action names (sorted for stable UI display)."""
    return sorted(REGISTRY.keys())


# ── Action registration ──────────────────────────────────────────────────────

def register(action: str,
             *,
             params_schema: Dict[str, Any] | None = None,
             validator: callable | None = None,
             doc: str | None = None) -> None:
    """Register an action in the global registry.

    This is called as a plain function, not a decorator:
        register("ROTATE", params_schema={"axis": str, "degrees": (int, float)},
                 validator=_rotate_validate, doc="Rotate the model")
    """
    entry: Dict[str, Any] = {
        "params_schema": params_schema if params_schema is not None else {},
        "validator": validator,
        "doc": doc or action,
    }
    REGISTRY[action] = entry


# ── Pre-registered actions ───────────────────────────────────────────────────

# --- Rotate ---
register(
    "ROTATE",
    params_schema={"axis": str, "degrees": (int, float), "duration": (int, float)},
    doc="Rotate the active model around the given axis by degrees over duration seconds.",
)

# --- Move ---
register(
    "MOVE",
    params_schema={"x": (int, float), "y": (int, float), "z": (int, float)},
    doc="Move the active model by the given offsets.",
)

# --- Scale ---
register(
    "SCALE",
    params_schema={"factor": (int, float)},
    doc="Scale the active model by the given factor.",
)

# --- Select ---
register(
    "SELECT",
    params_schema={"target": str},
    doc="Select an object/component by ID or name.",
)

# --- Deselect ---
register("DESELECT", doc="Deselect the currently selected object/component.")

# --- Explode ---
register(
    "EXPLODE",
    params_schema={"amount": (int, float)},
    doc="Explode the active model components apart. amount∈[0,1] or >1 for full.",
)

# --- Reassemble ---
register("REASSEMBLE", doc="Reassemble all exploded components back to rest positions.")

# --- HIDE ---
register(
    "HIDE",
    params_schema={"target": str},
    doc="Hide a component by name or category.",
)

# --- SHOW ---
register(
    "SHOW",
    params_schema={"target": str},
    doc="Show a previously hidden component.",
)

# --- ISOLATE ---
register(
    "ISOLATE",
    params_schema={"category": str},
    doc="Isolate components by category (show only that category).",
)

# --- FOCUS ---
register(
    "FOCUS",
    params_schema={"target": str},
    doc="Camera focus on a component or the active model.",
)

# --- ANALYZE ---
register("ANALYZE", params_schema={}, doc="Request technical analysis of the active model/selected component.")

# --- CHANGE_MATERIAL ---
register(
    "CHANGE_MATERIAL",
    params_schema={"target": str, "finish": str},
    doc="Change material finish of a component or active model.",
)

# --- CHANGE_COLOR ---
register(
    "CHANGE_COLOR",
    params_schema={"target": str, "color": str},
    doc="Change the hologram/accent color of a component or model.",
)

# --- CHANGE_HOLOGRAM ---
register(
    "CHANGE_HOLOGRAM",
    params_schema={"color": str},
    doc="Change the global hologram color (blue/cyan/white/amber/red or hex).",
)

# --- CHANGE_VIEW ---
register(
    "CHANGE_VIEW",
    params_schema={"view": str},
    doc="Switch to a named view (front, back, top, left, right, iso, cinematic).",
)

# --- COMPARE ---
register(
    "COMPARE",
    params_schema={"model_a": str, "model_b": str},
    doc="Compare two model presets side by side.",
)

# --- CREATE_MODEL ---
register(
    "CREATE_MODEL",
    params_schema={"prompt": str},
    doc="Generate a new procedural model from a natural language prompt.",
)

# --- SAVE_PROJECT ---
register(
    "SAVE_PROJECT",
    params_schema={"name": str},
    doc="Save the current scene state as a named project.",
)

# --- LOAD_PROJECT ---
register(
    "LOAD_PROJECT",
    params_schema={"name": str},
    doc="Load a previously saved project by name.",
)

# --- UNDO ---
register("UNDO", doc="Undo the last scene modification.")

# --- REDO ---
register("REDO", doc="Redo the previously undone modification.")

# --- RESET_VIEW ---
register("RESET_VIEW", doc="Reset camera, model transform, and explode state.")

# --- SCAN ---
register("SCAN", doc="Initiate a cinematic scan of the active model.")

# --- EXPLAIN ---
register("EXPLAIN", params_schema={}, doc="Request an AI visual explanation of how the active model works.")

# --- MODIFY_MODEL ---
register(
    "MODIFY_MODEL",
    params_schema={"instruction": str},
    doc="Modify the active model via a natural language instruction.",
)

# --- SET_MODE ---
register(
    "SET_MODE",
    params_schema={"mode": str},
    doc="Set the visual mode (normal|wireframe|xray|technical|blueprint|component).",
)

# --- ZOOM ---
register(
    "ZOOM",
    params_schema={"factor": (int, float)},
    doc="Zoom the camera in/out by the given factor (>0).",
)

# --- OPEN_RADIAL ---
register(
    "OPEN_RADIAL",
    params_schema={"anchor": str},
    doc="Open the radial holographic menu at the given screen anchor.",
)

# --- CLOSE_RADIAL ---
register("CLOSE_RADIAL", doc="Close the open radial holographic menu.")

# --- TOGGLE_VOICE ---
register("TOGGLE_VOICE", doc="Toggle voice-control mode on/off.")

# --- TOGGLE_DEBUG ---
register("TOGGLE_DEBUG", doc="Toggle developer/debug mode overlay.")

# --- TOGGLE_AUDIO ---
register("TOGGLE_AUDIO", doc="Mute/unmute interface audio.")

# --- FULLSCREEN ---
register("FULLSCREEN", doc="Toggle fullscreen mode.")

# --- SAY ---
register(
    "SAY",
    params_schema={"text": str},
    doc="Speak/confirm the given text via TTS (if enabled).",
)