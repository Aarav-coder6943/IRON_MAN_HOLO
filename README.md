# STARK-HOLO — Iron Man / Avengers Holographic Workstation


## Screenshots

![STARK-HOLO - holographic workstation boot sequence](docs/screenshots/iron_man_holo.png)

## Overview
A modular desktop/web application recreating the Iron Man / Avengers-style holographic workstation experience, running entirely on a normal laptop with webcam input and voice control. No physical hologram projector — the "hologram" is a real-time interactive 3D scene rendered on the laptop screen.

## Architecture
- **Frontend**: Vanilla JavaScript ES modules with Three.js (via CDN import map), MediaPipe hand tracking (CDN), Web Speech API for voice
- **Backend**: Python FastAPI with WebSockets, multi-key Gemini AI integration, SQLite project storage
- **AI**: Google Gemini API with structured output parsing, multi-key failover with exponential backoff
- **Computer Vision**: MediaPipe Hands landmark detection via browser webcam
- **3D**: Three.js with custom ShaderMaterial (fresnel rim, scanlines, noise), procedural geometry generation

## Quick Start

### 1. Environment Setup
Run `setup.bat` (Windows) once to create the Python virtual environment and install dependencies.

### 2. Configuration
Copy `.env.example` to `.env` and populate Gemini API keys:

```
GEMINI_API_KEY_01=your_key_here
GEMINI_API_KEY_02=your_key_here
...
GEMINI_API_KEY_10=your_key_here
```

> **Note:** real keys are configured locally in `.env` (gitignored) and are never committed to version control.

The application also accepts a comma-separated `GEMINI_API_KEYS` env var as fallback.

### 3. Launch
Run `run.bat` to start the server. This activates the venv and launches `python backend/main.py`.

The app will automatically:
- Create a cinematic boot sequence (dark screen → grid → system initialization → SYSTEM READY)
- Load a default MARK 50 armor preset
- Enable webcam hand tracking
- Start voice listening (press V to toggle)
- Open fullscreen on first click

## Project Structure

```
STARK-HOLO/
├── backend/                    # Python FastAPI backend
│   ├── main.py                 # App entry, routes, WS endpoint
│   ├── config.py               # Environment variables, key management
│   ├── logging_setup.py        # Structured logging
│   ├── ai/                     # Gemini client, key pool, intent engine
│   │   ├── key_pool.py         # Multi-key health tracking, failover
│   │   ├── gemini_client.py    # Structured command parsing
│   │   ├── schemas.py          # Pydantic command models
│   │   └── intent_engine.py    # Prompt building + validation
│   ├── commands/               # Whitelisted action registry
│   │   └── registry.py         # All 38+ whitelisted actions
│   ├── storage/                # SQLite project database
│   │   └── database.py
│   ├── api/                    # REST + WS routes
│   └── data/                   # Preset definitions
├── frontend/                   # Static frontend (CDN-based, no build step)
│   ├── index.html              # Main HTML application
│   ├── css/                    # Holographic themed CSS
│   ├── js/                     # ES modules
│   │   ├── core/               # bus, state, ws, config, tween
│   │   ├── engine/             # scene, materials, modelManager, modes, explode, effects
│   │   ├── vision/             # handTracker, gestures
│   │   ├── ui/                 # cursor, HUD, radial menu, labels, audio
│   │   └── voice/              # speech recognition
│   └── assets/                 # (procedural; no copyrighted assets)
├── presets/                    # Preset definition JSON
├── data/                       # SQLite projects database
├── requirements.txt            # Python dependencies
├── setup.bat                   # One-time environment setup
├── run.bat                     # Launch application
└── README.md                   # This file
```

## Features (Phase 1 — First Working Build)

The first version demonstrates all 12 first-version requirements:

1. **Application launches fullscreen** — click or press F11
2. **Holographic environment** — dark spatial background with grid, particles, rings
3. **3D model appears in center** — default MARK 50 armor (procedural geometry)
4. **Webcam detects a hand** — MediaPipe HandLandmarker via CDN
5. **Index finger controls holographic cursor** — reticle follows fingertip
6. **Pinch selects the model** — thumb-index tip distance triggers selection
7. **Hand movement rotates the model** — hand rotation → model Y-axis rotation
8. **Two-hand gesture zooms** — pinch with both hands changes camera distance
9. **Voice command changes the model view** — e.g., "Show internal components", "Rotate it 45 degrees"
10. **Gemini interprets natural-language commands** — via structured output
11. **Command engine executes validated commands** — registry-whitelisted only
12. **Holographic UI visually responds to every action** — outline, labels, mode changes, scan effects

## Additional Features (Roadmap / Future Phases)

- Full radial holographic menu system (VIEW/ANALYZE/COMPONENTS/MATERIAL/TRANSFORM/SIMULATE/AI/SYSTEM)
- Exploded view with component separation, labels, connection lines, ghost positions
- X-ray mode (gradual shell fade → internal reveal)
- Scanning mode (cinematic beam → geometry/material/component highlights)
- Technical analysis (callout lines, measurements, graphs, diagrams)
- AI explanation mode (visual walkthrough of model components)
- Compare mode (two models side-by-side with synchronized controls)
- Preset library (Iron Man: Mark 1–85, Spider-Man suits, Avengers characters)
- AI-assisted model creation (generate procedural robot arms, etc.)
- Project memory / versioning (save/load designs, undo/redo)
- Debug mode (FPS, frame time, GPU, hand landmarks, gesture state, AI latency)
- Multi-key Gemini failover with exponential backoff cooldown
- Procedural model generation from natural language prompts
- Design history versioning

## Browser Support
- **Chrome / Edge** (recommended) — full Web Speech API, MediaPipe, WebGL 2 support
- **Firefox** — MediaPipe via software fallback (no GPU delegate), voice not supported
- **Safari** — limited; may require iOS 17+ for camera permission

## Security & Privacy
- Gemini API keys never exposed to the browser; all AI processing happens server-side via FastAPI WebSocket
- No arbitrary code execution from voice commands — only whitelisted actions access scene functions
- Camera access requires explicit user gesture (click-to-start) per browser policy
- microphone access only when voice-control mode is explicitly enabled
- All AI commands validated against a strict registry before scene modification
- Keys stored only in `.env` (gitignored); never hard-coded in source

## Development
- Add new presets by editing `presets/presets.json` — no code changes required
- Add new model builders in `backend/ai/gemini_client.py` `generate_design_spec()`
- Extend the command registry in `backend/commands/registry.py`
- Frontend modules are loosely coupled via the event bus (`BUS.on` / `BUS.emit`)
- Debug overlay (F3) shows FPS, landmarks, gesture state, WS status, AI latency
- Performance targets: 60+ FPS minimum; hand tracking at ~30Hz throttled to avoid freezing render thread

## Known Limitations (Phase 1)
- No physical hologram projector (screen-based 3D only)
- Gemini API requires internet connection; offline rule-based fallback available
- MediaPipe performance varies by GPU; software fallback may be slower
- Voice commands limited to Chrome/Edge Web Speech API
- Procedural models are original geometry, not movie-accurate replicas
- Two-hand gesture tracking simplified (improved in future phases)

## License
Open source-friendly — see individual files for licensing. Generated with ❤️ for the STARK-HOLO project.

---

**About the author:** I'm Aarav, a 15-year-old developer, and this project is one of my self-taught experiments. Found a bug or have an idea? Open an issue — I'd love to hear it.