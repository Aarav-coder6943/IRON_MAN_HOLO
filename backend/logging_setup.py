"""STARK-HOLO structured logging setup."""
import logging
import time
from pathlib import Path
from .config import BASE_DIR, LOGS_DIR

log_file = LOGS_DIR / "stark-holo.log"
logger = logging.getLogger("stark-holo")
logger.setLevel(logging.INFO)

# Avoid duplicate handlers if module reloaded
if not logger.handlers:
    # File handler with rotation-aware formatting
    fh = logging.FileHandler(log_file, encoding="utf-8")
    fh.setLevel(logging.INFO)
    file_formatter = logging.Formatter(
        "%(asctime)s | %(levelname)-8s | %(name)s | %(funcName)s:%(lineno)d | %(message)s"
    )
    fh.setFormatter(file_formatter)
    logger.addHandler(fh)

    # Console handler (stdout)
    ch = logging.StreamHandler()
    ch.setLevel(logging.WARNING)  # keep console less noisy; use logger directly for debug
    console_formatter = logging.Formatter(
        "%(levelname)-8s | %(name)s:%(funcName)s:%(lineno)d - %(message)s"
    )
    ch.setFormatter(console_formatter)
    logger.addHandler(ch)

# Convenience: module-level logger instance
log = logger

def info(msg: str, *args, **kwargs):
    log.info(msg, *args, **kwargs)

def warning(msg: str, *args, **kwargs):
    log.warning(msg, *args, **kwargs)

def error(msg: str, *args, **kwargs):
    log.error(msg, *args, **kwargs)

def exception(msg: str, *args, **kwargs):
    log.exception(msg, *args, **kwargs)


def start_request_log(request_id: str):
    info(f"REQUEST_START | id={request_id}")

def end_request_log(request_id: str, latency_ms: float, ok: bool, kind: str = ""):
    status = "OK" if ok else "FAIL"
    info(f"REQUEST_END | id={request_id} | status={status} | latency={latency_ms:.1f}ms | kind={kind}")