"""STARK-HOLO Gemini client wrapper with structured output and intent parsing."""
from __future__ import annotations

import json
import logging
import time
from typing import Any, Dict, List, Optional, Tuple

from backend.ai.key_pool import KeyPool, KeyRecord  # absolute import from project root
from backend.commands.registry import REGISTRY, list_actions, validate as cmd_validate
from backend.logging_setup import info, error, exception

log = logging.getLogger("stark-holo.ai")

# ── Pydantic command schema ──────────────────────────────────────────────────

from pydantic import BaseModel, Field  # type: ignore

class AICommand(BaseModel):
    """A single structured command from Gemini."""
    action: str = Field(description="The whitelisted action name")
    target: str = Field(default="active_model", description="Target model or component")
    params: Dict[str, Any] = Field(default_factory=dict, description="Action-specific parameters")

    # Validation is enforced post-parse via the registry's validate() function


class AIResponse(BaseModel):
    """The Gemini response envelope — commands + optional natural language say text."""
    commands: List[AICommand] = Field(default_factory=list, description="Validated commands to execute")
    say: str = Field(default="", description="Optional short confirmation text <= 90 chars")
    explanation: str = Field(default="", description="Optional longer explanation for UI display")


# ── Intent Engine ────────────────────────────────────────────────────────────

class IntentEngine:
    """Convert natural language user intent into validated Gemini commands."""

    def __init__(self, key_pool: KeyPool):
        self.key_pool = key_pool
        self.model: str = "gemini-2.5-flash"
        self._response_schema = AIResponse

    def _build_system_prompt(self, context: Dict[str, Any]) -> str:
        parts = [
            "You are STARK-HOLO COMMAND CORE, the intent parser of a holographic 3D workstation.",
            "Convert the user's natural language into STRICT JSON conforming to the AIResponse schema below.",
            "Never output prose, explanations, or markdown fences — only the JSON object.",
            "Resolve references: 'it/the model/armor' → active_model; 'that/this' → hovered or selected object.",
            "Prefer minimal relative edits. Degrees are relative unless user says absolute ('turn to face me' → ROTATE y to 0).",
            "Allowed actions and their param schemas:",
        ]

        registry = __import__("backend.commands.registry", fromlist=["REGISTRY"]).REGISTRY
        for action_name, entry in sorted(registry.items()):
            schema = entry["params_schema"]
            if schema:
                schema_str = ", ".join(
                    f"{k}: {list(type(v).__name__ for v in schema.values())}"
                )
                parts.append(f"  - {action_name}: {schema_str}")
            else:
                parts.append(f"  - {action_name}: (no mandatory params)")

        parts.extend([
            "Output format (JSON only, no code fences):",
            '{ "commands": [{"action": "action_name", "target": "target_name", "params": {"degrees": 45}}, "say": "confirmation text"]}',
            "If the request is unclear or ambiguous, return {commands: [], say: '<clarifying question>'}.",
            "If the request cannot be mapped to any whitelisted action, return {commands: [], say: ''}.",
            "Keep 'say' short (max 90 characters) and friendly.",
        ])

        parts.append("\nCurrent session context:")
        for k, v in context.items():
            parts.append(f"  {k}: {v}")

        return "\n".join(parts)

    async def interpret(
        self,
        user_text: str,
        context: Dict[str, Any],
    ) -> Tuple[Optional[AIResponse], float]:
        start_ts = time.time()

        system_prompt = self._build_system_prompt(context)
        contents = [user_text]

        response, latency_ms = await self.key_pool.generate_content(
            model=self.model,
            contents="\n".join(contents),
            response_schema=self._response_schema,
            system_instruction=system_prompt,
            temperature=0.2,
            max_output_tokens=1024,
        )

        if response and response.commands:
            validated_cmds: List[Dict[str, Any]] = []
            for cmd in response.commands:
                ok, err = cmd_validate(cmd.action, cmd.params.dict() if hasattr(cmd.params, 'dict') else cmd.params)
                if ok:
                    validated_cmds.append({
                        "action": cmd.action,
                        "target": cmd.target,
                        "params": cmd.params.dict() if hasattr(cmd.params, 'dict') else dict(cmd.params),
                    })
                else:
                    log.warning(f"Gemini generated disallowed command rejected: {err}")
            response.commands = validated_cmds
        else:
            response.commands = []

        if not response.commands and not response.say:
            response.say = "I'm not sure how to help with that."

        end_ts = time.time()
        actual_latency = (end_ts - start_ts) * 1000
        return response, actual_latency

    async def generate_design_spec(
        self,
        user_prompt: str,
        existing_spec: Optional[Dict[str, Any]] = None,
    ) -> Tuple[Optional[Dict[str, Any]], float]:
        start_ts = time.time()

        system_prompt = """You are STARK-HOLO DESIGN CORE. Generate a procedural 3D model specification 
        as JSON. Include parts with ids, roles (shell/internal/mechanical/detail), shapes, 
        sizes [x,y,z], positions [x,y,z], rotations [rx,ry,rz], roles, and accent colors (#hex). 
        Keep total parts between 8 and 24. Scale the whole model so it's roughly 1.5 units tall. 
        If modifying an existing spec, merge the existing structure with the new instruction, 
        incrementing the version. Return JSON ONLY, no prose, no fences.

        DesignSpec schema (JSON):
        {
          "name": "string",
          "style": "mech|armor|drone|reactor|generic",
          "palette": {"primary": "#hex", "accent": "#hex", "trim": "#hex"},
          "parts": [
            {"id":"string","shape":"box|cylinder|sphere|capsule|torus|cone","size":[x,y,z],"pos":[x,y,z],"rot":[rx,ry,rz],"role":"shell|internal|mechanical|detail","color":"#hex"}
          ],
          "animations": ["string"]
        }"""

        user_content = user_prompt
        if existing_spec:
            user_content = f"EXISTING SPEC:\n{json.dumps(existing_spec, indent=2)}\n\nINSTRUCTION: {user_prompt}"

        try:
            response, latency_ms = await self.key_pool.generate_content(
                model=self.model,
                contents=user_content,
                response_schema=Dict[str, Any],
                system_instruction=system_prompt,
                temperature=0.3,
                max_output_tokens=2048,
            )

            raw = None
            if hasattr(response, "text") and response.text:
                raw = response.text.strip()
            elif hasattr(response, "content") and response.content:
                raw = str(response.content).strip()

            if raw:
                start = raw.index("{")
                end = raw.rindex("}") + 1
                parsed = json.loads(raw[start:end])
                if "parts" in parsed or "style" in parsed:
                    if existing_spec and "version" not in parsed:
                        parsed["version"] = existing_spec.get("version", 1) + 1
                    return parsed, latency_ms
            return {}, latency_ms

        except Exception as e:
            error(f"Gemini design generation failed: {e}")
            return {}, (time.time() - start_ts) * 1000

    async def explain_model(
        self,
        context: Dict[str, Any],
        target_component: Optional[str] = None,
    ) -> Tuple[Optional[Dict[str, Any]], float]:
        start_ts = time.time()

        system_prompt = """You are STARK-HOLO EXPLAINER. Provide a visual, step-by-step explanation 
        of how the specified component of a holographic engineering model works. 
        Output JSON ONLY with schema:

        {
          "steps": [
            {"component":"part_name","text":"200-char max explanation","motion":"rotate|pulse|none"}
          ],
          "summary":"one-sentence summary"
        }

        Guidelines:
        - Each step should correspond to a visual action the system will perform.
        - 'motion' indicates what the hologram should animate: 'rotate' = slow spin,
          'pulse' = subtle glow pulse, 'none' = static highlight.
        - Keep each 'text' under 200 characters.
        - 3-6 steps maximum.
        - If no target_component specified, explain the active model's overall function.
        - Maintain scene context from the conversation."""
        
        user_content = target_component or "active_model"
        if context.get("active_model"):
            user_content = f"active_model_name={context['active_model'].get('name','')}, " \
                           f"components={context['active_model'].get('components',[])}, " \
                           f"target_component={target_component or 'auto'}"

        try:
            response, latency_ms = await self.key_pool.generate_content(
                model=self.model,
                contents=user_content,
                response_schema=Dict[str, Any],
                system_instruction=system_prompt,
                temperature=0.1,
                max_output_tokens=1024,
            )

            raw = None
            if hasattr(response, "text") and response.text:
                raw = response.text.strip()
            elif hasattr(response, "content") and response.content:
                raw = str(response.content).strip()

            if raw:
                start = raw.index("{")
                end = raw.rindex("}") + 1
                parsed = json.loads(raw[start:end])
                if "steps" in parsed and isinstance(parsed["steps"], list):
                    for step in parsed["steps"]:
                        if not isinstance(step, dict):
                            continue
                        step.setdefault("component", target_component or "active_model")
                        step.setdefault("text", str(step.get("text", ""))[:200])
                        step.setdefault("motion", "none")
                    parsed.setdefault("summary", "Analysis complete")
                    return parsed, latency_ms
            return {}, latency_ms

        except Exception as e:
            error(f"Gemini explain generation failed: {e}")
            return {}, (time.time() - start_ts) * 1000