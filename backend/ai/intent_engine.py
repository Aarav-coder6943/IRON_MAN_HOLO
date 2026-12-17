"""STARK-HOLO AI intent engine — bridges natural language to validated commands."""
from __future__ import annotations

import re
import time
from typing import Any, Dict, List, Optional, Tuple

from backend.ai.gemini_client import IntentEngine as GE, AIResponse, AICommand
from backend.commands.registry import REGISTRY, list_actions, validate as cmd_validate
from backend.logging_setup import info, warning, error


class CommandValidator:
    """Secondary validation layer that runs Gemini output through rule-based checks."""

    _rotate_pat = re.compile(r"\brotate(it)?\s+(?:the\s+)?(?:model|it)?\s*(?:by\s+)?([-\d.]+)?\s*(degrees?)?\s*(?:on\s+)?(x|y|z)?\s*?", re.I)
    _scale_pat = re.compile(r"\b(make it\s+)?(bigger|larger|smaller|small)\b", re.I)
    _explode_pat = re.compile(r"\b(explode|blow it)\s*(?:\s+(?:(\d+(?:\.\d+)?)\s*percent?)?)?", re.I)
    _reset_pat = re.compile(r"\b(reset|go\s+back|return\s+to\s+normal)\b", re.I)
    _zoom_in_pat = re.compile(r"\b(zoom\s+)?in\b", re.I)
    _zoom_out_pat = re.compile(r"\b(zoom\s+)?out\b", re.I)
    _load_pat = re.compile(r"\b(load|open)\s+(?:the\s+)?(mark\s+)?([a-z0-9\s]+?)(?:\s|$)", re.I)
    _hide_pat = re.compile(r"\b(hide|remove)\s+(?:the\s+)?(?:left|right|front|back|arm|leg|component)?\s*", re.I)
    _show_pat = re.compile(r"\b(show|reveal)\s+(?:the\s+)?(?:left|right|front|back|arm|leg)?\s*", re.I)
    _analyze_pat = re.compile(r"\b(analyze|examine|study)\s+(?:this|it)\b", re.I)
    _scan_pat = re.compile(r"\b(scan)\b", re.I)
    _xray_pat = re.compile(r"\b(x-ray|xray)\b", re.I)
    _wireframe_pat = re.compile(r"\b(wireframe)\b", re.I)
    _normal_pat = re.compile(r"\b(normal)\b", re.I)
    _compare_pat = re.compile(r"\b(compare)\s+(?:mark\s+)?([a-z0-9\s]+?)(?:\s|$)", re.I)
    _help_pat = re.compile(r"\b(help|what)\b", re.I)

    @staticmethod
    def _try_parse_rotate(text: str) -> Optional[Dict[str, Any]]:
        m = CommandValidator._rotate_pat.search(text)
        if not m:
            return None
        degrees = m.group(2)
        degrees = float(degrees) if degrees else 45.0
        axis = m.group(3) or "y"
        axis = (axis or "y").lower()
        if axis not in ("x", "y", "z"):
            axis = "y"
        return {"action": "ROTATE", "target": "active_model",
                "params": {"axis": axis, "degrees": degrees, "duration": 1.0}}

    @staticmethod
    def _try_parse_scale(text: str) -> Optional[Dict[str, Any]]:
        m = CommandValidator._scale_pat.search(text)
        if not m:
            return None
        bigger = m.group(1) is not None
        if bigger:
            return {"action": "SCALE", "target": "active_model",
                    "params": {"factor": 1.25, "duration": 0.8}}
        else:
            return {"action": "SCALE", "target": "active_model",
                    "params": {"factor": 0.8, "duration": 0.8}}

    @staticmethod
    def _try_parse_explode(text: str) -> Optional[Dict[str, Any]]:
        m = CommandValidator._explode_pat.search(text)
        if not m:
            return None
        pct_str = m.group(2)
        amount = 1.0
        if pct_str:
            try:
                pct = float(pct_str.rstrip("%"))
                amount = pct / 100.0
            except ValueError:
                amount = 1.0
        return {"action": "EXPLODE", "target": "active_model",
                "params": {"amount": amount}}

    @staticmethod
    def _try_parse_reset(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._reset_pat.search(text):
            return {"action": "RESET_VIEW", "target": "active_model", "params": {}}
        return None

    @staticmethod
    def _try_parse_zoom(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._zoom_in_pat.search(text):
            return {"action": "ZOOM", "target": "active_model",
                    "params": {"factor": 1.1, "duration": 0.5}}
        if CommandValidator._zoom_out_pat.search(text):
            return {"action": "ZOOM", "target": "active_model",
                    "params": {"factor": 0.9, "duration": 0.5}}
        return None

    @staticmethod
    def _try_parse_load(text: str) -> Optional[Dict[str, Any]]:
        m = CommandValidator._load_pat.search(text)
        if not m:
            return None
        preset_name = m.group(2).strip().lower()
        preset_map = {
            "mark 1": "mark_1", "mark 2": "mark_2", "mark 3": "mark_3",
            "mark 5": "mark_5", "mark 6": "mark_6", "mark 7": "mark_7",
            "mark 42": "mark_42", "mark 43": "mark_43", "mark 44": "mark_44",
            "mark 45": "mark_45", "mark 46": "mark_46", "mark 47": "mark_47",
            "mark 50": "mark_50", "mark 85": "mark_85",
            "iron spider": "iron_spider", "advanced suit": "advanced_suit",
            "integrated suit": "integrated_suit", "tech suit": "tech_suit",
            "classic": "classic",
        }
        preset_id = preset_map.get(preset_name, f"_{preset_name}")
        return {"action": "LOAD_MODEL", "target": "active_model",
                "params": {"preset_id": preset_id}}

    @staticmethod
    def _try_parse_analyze(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._analyze_pat.search(text):
            return {"action": "ANALYZE", "target": "active_model", "params": {}}
        return None

    @staticmethod
    def _try_parse_scan(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._scan_pat.search(text):
            return {"action": "SCAN", "target": "active_model", "params": {}}
        return None

    @staticmethod
    def _try_parse_xray(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._xray_pat.search(text):
            return {"action": "SET_MODE", "target": "active_model",
                    "params": {"mode": "xray"}}
        return None

    @staticmethod
    def _try_parse_wireframe(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._wireframe_pat.search(text):
            return {"action": "SET_MODE", "target": "active_model",
                    "params": {"mode": "wireframe"}}
        return None

    @staticmethod
    def _try_parse_normal(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._normal_pat.search(text):
            return {"action": "SET_MODE", "target": "active_model",
                    "params": {"mode": "normal"}}
        return None

    @staticmethod
    def _try_parse_compare(text: str) -> Optional[Dict[str, Any]]:
        m = CommandValidator._compare_pat.search(text)
        if not m:
            return None
        model_b = m.group(2).strip().lower()
        model_map = {
            "captain america": "captain_america",
            "thor": "thor",
            "hulk": "hulk",
            "black panther": "black_panther",
            "ant man": "ant_man",
            "wasp": "wasp",
            "vision": "vision",
            "war machine": "war_machine",
            "falcon": "falcon",
        }
        model_b_id = model_map.get(model_b, f"__{model_b}")
        return {"action": "COMPARE", "target": "session",
                "params": {"model_a": "mark_50", "model_b": model_b_id}}

    @staticmethod
    def _try_parse_compare_generic(text: str) -> Optional[Dict[str, Any]]:
        names = re.findall(r"\b(mark\s+\d+|mark_\d+|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)", text, re.I)
        if len(names) >= 2:
            return {"action": "COMPARE", "target": "session",
                    "params": {"model_a": names[0], "model_b": names[1]}}
        return None

    @staticmethod
    def _try_parse_help(text: str) -> Optional[Dict[str, Any]]:
        if CommandValidator._help_pat.search(text):
            return {"action": "SAY", "target": "user",
                    "params": {"text": "Available voice commands include: rotate, explode, scan, analyze, x-ray, wireframe, normal mode, compare models, load preset, hide/show components, reset view, zoom in/out."}}
        return None

    @classmethod
    def try_rule_based(cls, text: str) -> Optional[Dict[str, Any]]:
        handlers = [
            cls._try_parse_help,
            cls._try_parse_rotate,
            cls._try_parse_scale,
            cls._try_parse_explode,
            cls._try_parse_reset,
            cls._try_parse_zoom,
            cls._try_parse_load,
            cls._try_parse_analyze,
            cls._try_parse_scan,
            cls._try_parse_xray,
            cls._try_parse_wireframe,
            cls._try_parse_normal,
            cls._try_parse_compare,
            cls._try_parse_compare_generic,
        ]
        for handler in handlers:
            result = handler(text)
            if result is not None:
                return result
        return None


class IntentProcessor:
    """Process user natural language into a list of validated commands."""

    def __init__(self, gemini_engine: GE, key_pool):
        self.gemini = gemini_engine
        self.keys = key_pool
        self.last_context: Dict[str, Any] = {
            "active_model": None,
            "components": [],
            "selected": None,
            "hovered": None,
            "mode": "normal",
            "holo_color": "cyan",
        }

    def set_context(self, context: Dict[str, Any]):
        self.last_context.update(context)

    async def process(
        self,
        user_text: str,
        *,
        force_fallback: bool = False,
    ) -> Tuple[List[Dict[str, Any]], str, float]:
        start_ts = time.time()
        commands: List[Dict[str, Any]] = []
        say = ""

        # 1) Try rule-based fallback first
        if not force_fallback:
            rule_result = CommandValidator.try_rule_based(user_text)
            if rule_result is not None:
                ok, err = cmd_validate(rule_result["action"], rule_result["params"])
                if ok:
                    commands.append(rule_result)
                    say = f"Understood: {rule_result['action']}."
                    end_ts = time.time()
                    return commands, say, (end_ts - start_ts) * 1000
                else:
                    warning(f"Rule-based command rejected by registry: {err}")

        # 2) Gemini interpretation
        context = self.last_context.copy()
        try:
            ai_response, gem_latency = await self.gemini.interpret(user_text, context)
            latency = gem_latency
        except Exception as e:
            error(f"Gemini interpretation error: {e}")
            ai_response = None
            latency = 0

        if ai_response is not None:
            commands.extend(ai_response.commands)
            say = ai_response.say or say
            if not say:
                say = "Command processed."

        if not commands:
            rule2 = CommandValidator.try_rule_based(user_text)
            if rule2 is not None:
                ok, err = cmd_validate(rule2["action"], rule2["params"])
                if ok:
                    commands.append(rule2)
                    say = "Understood (fallback mode)."
                else:
                    say = "I'm not sure how to help with that."
            else:
                say = "I'm not sure how to help with that."

        final_cmds: List[Dict[str, Any]] = []
        for cmd in commands:
            ok, err = cmd_validate(cmd.get("action", ""), cmd.get("params", {}))
            if ok:
                final_cmds.append(cmd)
            else:
                warning(f"Final command validation rejected: {err}")

        end_ts = time.time()
        actual_latency = (end_ts - start_ts) * 1000
        return final_cmds, say, actual_latency