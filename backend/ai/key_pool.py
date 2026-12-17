"""STARK-HOLO Gemini multi-key pool with health tracking, exponential backoff, and failover."""
from __future__ import annotations

import asyncio
import random
import time
from collections.abc import Coroutine
from typing import Dict, List, Optional, Tuple

from backend.config import Settings  # absolute import from project root


class KeyRecord:
    """Tracks health of a single Gemini API key."""
    __slots__ = ("key_id", "key", "consecutive_failures", "last_failure_ts",
                 "cooldown_until", "disabled", "last_success_ts",
                 "last_success_latency_ms", "last_used_ts")

    def __init__(self, key_id: str, key: str):
        self.key_id = key_id
        self.key = key
        self.consecutive_failures = 0
        self.last_failure_ts: float | None = None
        self.cooldown_until: float | None = None
        self.disabled = False
        self.last_success_ts: float | None = None
        self.last_success_latency_ms: float | None = None
        self.last_used_ts: float | None = None

    @property
    def is_healthy(self) -> bool:
        if self.disabled:
            return False
        if self.cooldown_until and time.time() < self.cooldown_until:
            return False
        return True

    def mark_success(self, latency_ms: float):
        self.consecutive_failures = 0
        self.last_success_ts = time.time()
        self.last_success_latency_ms = latency_ms
        self.last_used_ts = time.time()
        self.cooldown_until = None
        self.disabled = False

    def mark_failure(self, status: int | None):
        self.consecutive_failures += 1
        self.last_failure_ts = time.time()
        if status == 429:
            self._enter_cooldown()
        elif status in (401, 403):
            self.disabled = True
            self.cooldown_until = None

    def _enter_cooldown(self):
        base = 30 * (2 ** max(self.consecutive_failures - 1, 0))
        self.cooldown_until = time.time() + min(base, 600)


class KeyPool:
    """Manages a pool of Gemini API keys with round-robin selection and failover."""

    def __init__(self, keys: List[str] | None = None):
        self.records: Dict[str, KeyRecord] = {}
        key_list = keys or Settings.GEMINI_API_KEYS
        for i, key in enumerate(key_list, start=1):
            key_id = f"KEY_{i:02d}"
            self.records[key_id] = KeyRecord(key_id, key)
        if not self.records:
            self.records["PLACEHOLDER"] = KeyRecord("PLACEHOLDER", "")

    def healthy_keys(self) -> List[KeyRecord]:
        return [r for r in self.records.values() if r.is_healthy]

    def pick_key(self) -> Optional[KeyRecord]:
        healthy = self.healthy_keys()
        if not healthy:
            return None
        import time as _t
        idx = int(_t.time() * 1000) % len(healthy)
        return healthy[idx]

    def report_success(self, key_id: str, latency_ms: float):
        if key_id in self.records:
            self.records[key_id].mark_success(latency_ms)

    def report_failure(self, key_id: str, status: int):
        if key_id in self.records:
            self.records[key_id].mark_failure(status)

    def status_summary(self) -> Dict[str, object]:
        healthy = len(self.healthy_keys())
        disabled = sum(1 for r in self.records.values() if r.disabled)
        in_cooldown = sum(
            1 for r in self.records.values()
            if r.cooldown_until and time.time() < r.cooldown_until
        )
        return {
            "total": len(self.records),
            "healthy": healthy,
            "disabled": disabled,
            "in_cooldown": in_cooldown,
        }

    async def generate_content(
        self,
        model: str,
        contents: str,
        response_schema: type,
        *,
        system_instruction: str | None = None,
        temperature: float = 0.2,
        max_output_tokens: int | None = None,
    ) -> Tuple[object, float]:
        last_exception: Exception | None = None
        key_to_use: Optional[KeyRecord] = self.pick_key()

        if key_to_use is None or key_to_use.key == "":
            raise RuntimeError("No available Gemini keys for content generation")

        from google import genai
        client = genai.Client(api_key=key_to_use.key)

        attempt = 0
        max_attempts = len(self.healthy_keys()) + 1

        while attempt < max_attempts:
            attempt += 1
            start_ts = time.time()
            try:
                config_kwargs: dict = {
                    "model": model,
                    "contents": contents,
                    "response_mime_type": "application/json",
                    "response_schema": response_schema,
                    "temperature": temperature,
                }
                if max_output_tokens is not None:
                    config_kwargs["max_output_tokens"] = max_output_tokens
                if system_instruction:
                    config_kwargs["system_instruction"] = system_instruction

                response = client.models.generate_content(**config_kwargs)
                latency_ms = (time.time() - start_ts) * 1000
                self.report_success(key_to_use.key_id, latency_ms)
                return response, latency_ms

            except Exception as e:
                last_exception = e
                status = getattr(e, "status", None) or getattr(getattr(e, "response", None), "status", None)
                self.report_failure(key_to_use.key_id, status or 0)

                if key_to_use.disabled:
                    key_to_use = self.pick_key()
                    if key_to_use is None or key_to_use.key == "":
                        raise RuntimeError("All Gemini keys exhausted/disabled") from last_exception
                    continue

                await asyncio.sleep(0.1 * attempt)
                key_to_use = self.pick_key()
                if key_to_use is None or key_to_use.key == "":
                    raise RuntimeError("All Gemini keys exhausted/disabled") from last_exception
                continue

        raise RuntimeError("All Gemini key attempts exhausted") from last_exception