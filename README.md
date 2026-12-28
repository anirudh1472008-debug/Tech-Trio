# InkAlive

**Sketch it. See the science come alive.**

InkAlive is a sketch-to-simulation physics lab built by **Tech-Trio**. A student can upload a hand-drawn physics diagram, let Gemini identify the experiment and its visible values, confirm or edit the setup, and then run a deterministic local simulation with animation, live graphs, and calculated results.

The physics engine never calls an external model. Gemini only interprets the sketch; all calculations and visualizations run locally in the browser.

---

## Key Features

- **Sketch interpretation** — upload a PNG, JPG, WEBP, or GIF and receive a proposed experiment with canonical parameter values.
- **Human confirmation step** — every value is editable before simulation; defaults and values read from the sketch are labeled clearly, and uncertain values are flagged.
- **Multiple entry paths** — try a sample scene or enter values manually without configuring an API key.
- **Local physics engine** — 11 deterministic experiments with playback controls, formulas, assumptions, summaries, and live plots.
- **3D setup preview** — an optional React Three Fiber preview of the selected experiment before starting the lab.
- **Shared contract** — experiment IDs, parameter names, units, ranges, and defaults are defined once in `physics-engine/contracts/experiments.json` and consumed by both the frontend and backend.
- **Resilient backend** — image validation/resizing, bounded timeouts, retry handling, response caching, schema validation, and safe error messages.

---

## Architecture

```text
┌──────────────────────────────┐
│  Frontend (React + Vite)     │
│  Upload → Confirm → Preview  │
└──────────────┬───────────────┘
               │ POST /api/interpret (image + hint)
               ▼
┌──────────────────────────────┐
│  Backend (FastAPI)           │
│  Validate image → Gemini     │
│  → Normalize scene JSON      │
└──────────────┬───────────────┘
               │ confirmed scene JSON
               ▼
┌──────────────────────────────┐
│  Physics Engine (ES modules) │
│  Local solvers + renderers   │
│  /physics-engine/index.html  │
└──────────────────────────────┘
```

### Components

| Component | Location | Responsibility |
| --- | --- | --- |
| Frontend UI | `frontend/src/App.jsx` | Hero/landing page, upload modal, confirm form, validation, session handoff |
| 3D preview | `frontend/src/ScenePreview.jsx` | React Three Fiber setup preview for the selected experiment |
| Hero doodles | `frontend/src/PhysicsDoodles.jsx` | Minimal SVG line-art physics illustrations in the hero |
| Scene bridge | `frontend/src/engineBridge.js` | Converts a validated UI scene into the engine’s canonical scene format |
| Scene helpers | `frontend/scene.js` | Labels, editable examples, validation, legacy alias handling |
| Cursor effect | `frontend/src/components/ui/magnetic-cursor.{jsx,css}` | Decorative magnetic cursor with reduced-motion support |
| Vite config | `frontend/vite.config.js` | React build, `/api` proxy, serving/copying the adjacent physics engine |
| Physics engine | `physics-engine/` | Dependency-free solvers, playback transport, canvas renderers, contracts, tests |
| Interpretation API | `backend/app/` | FastAPI application, Gemini service, image processing, normalization, caching |
| Samples | `backend/samples/` | Canonical sample scenes for all 11 experiments |

---

## Repository Structure

```text
.
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── scene.js
│   ├── styles.css
│   ├── src/
│   │   ├── App.jsx
│   │   ├── ScenePreview.jsx
│   │   ├── PhysicsDoodles.jsx
│   │   ├── engineBridge.js
│   │   ├── main.jsx
│   │   └── components/ui/
│   └── tests/
│       └── engineBridge.test.js
├── backend/
│   ├── app/
│   ├── samples/
│   ├── tests/
│   ├── requirements.txt
│   └── README.md
├── physics-engine/
│   ├── contracts/
│   ├── renderers/
│   ├── simulations/
│   ├── tests/
│   ├── engine.js
│   ├── player.js
│   ├── index.html
│   ├── main.js
│   ├── server.js
│   └── README.md
├── .gitignore
└── README.md
```

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, React Three Fiber, Drei, Three.js, CSS |
| Backend | Python, FastAPI, Pydantic v2, Google GenAI SDK, Pillow |
| Physics engine | Vanilla JavaScript (ES modules), HTML Canvas, Node test runner |
| Testing | Node test runner, pytest |
| Shared contract | JSON Schema + experiment contract JSON |

---

## Supported Experiments

All 11 experiments are available in the frontend dropdown, Gemini interpretation, sample scenes, and simulation lab.

| ID | Experiment | Model scope |
| --- | --- | --- |
| `pulley` | Atwood machine | Fixed ideal pulley, two hanging masses |
| `projectile` | Ballistic motion | No drag, level ground |
| `free_fall` | Gravity drop | Downward initial velocity, no drag |
| `inclined_plane` | Friction on a ramp | Equal static/kinetic coefficient, released from rest |
| `pendulum` | Small-angle pendulum | Initial angle at most 15° |
| `spring_mass` | Horizontal spring–mass | Ideal Hooke oscillator, no damping |
| `collision` | 1-D collision | Instantaneous point contact, no external force |
| `circular_motion` | Uniform circular motion | Fixed radius and speed |
| `waves` | Two-wave superposition | Same wavelength and frequency |
| `refraction` | Planar Snell interface | Geometric rays; incident-angle sweep plot |
| `dc_circuit` | Two-resistor DC circuit | Series or parallel, ideal source, steady state |

Energy is in joules, forces in newtons, distances in metres, and angles in degrees. Visible object sizes are schematic, and simulations use idealized educational models. See `physics-engine/README.md` for full formulas, assumptions, and limitations.

---

## Getting Started

### Prerequisites

- **Node.js 20.19+** (Node 24 is tested) and npm
- **Python 3.10+** and pip
- A **Gemini API key** is optional. Manual entry and sample scenes work without it; sketch interpretation requires `GEMINI_API_KEY`.

### 1. Start the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
GEMINI_API_KEY=your_key_here
```

Then run the API:

```bash
chmod 600 .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Optional environment variables (see `backend/app/config.py`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model used for interpretation |
| `MAX_IMAGE_MB` | `8` | Maximum uploaded image size |
| `MAX_IMAGE_DIMENSION` | `1536` | Images are resized to fit this dimension |
| `JPEG_QUALITY` | `85` | Compression quality for normalized images |
| `GEMINI_TIMEOUT_SECONDS` | `25` | Per-request provider timeout |
| `GEMINI_MAX_RETRIES` | `1` | Retries for transient timeouts (capped at 2) |
| `CACHE_TTL_SECONDS` | `1800` | Interpretation cache lifetime |
| `CACHE_MAX_ITEMS` | `100` | Maximum cached interpretations |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins |

API documentation is available at <http://127.0.0.1:8000/docs>.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL Vite prints, usually <http://localhost:5173>. Vite proxies `/api` to the backend on port 8000.

The standalone physics lab can also be run directly from `physics-engine/`:

```bash
npm start --prefix physics-engine
```

This serves the engine harness at <http://localhost:5174> with no dependencies or API key.

---

## Usage Workflow

1. **Upload a sketch** — choose a PNG/JPG/WEBP/GIF up to the configured limit, or open **Enter values manually** / **Try a sample scene**.
2. **Interpret** — the backend validates the image, asks Gemini to identify a supported experiment and visible values, and returns a normalized scene. Missing values stay `null` and are flagged as uncertain.
3. **Confirm the setup** — the frontend fills editable defaults for missing values, labels their origin, and lets the student correct the experiment or any parameter. The optional 3D preview is for visual confirmation only.
4. **Start the simulation** — the confirmed canonical scene is passed to the local physics engine, which computes animation samples, summaries, and plots on the device.

---

## API Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/experiments` | Returns the 11 supported experiment IDs |
| `GET` | `/api/samples` | Lists experiments with local sample scenes |
| `GET` | `/api/samples/{experiment}` | Returns one local sample scene |
| `POST` | `/api/interpret` | Interprets an uploaded sketch |

`POST /api/interpret` accepts `multipart/form-data`:

- `image` — sketch file (required)
- `experiment_hint` — experiment ID or `auto` (default)
- `known_values` — optional JSON object string of user-known values

The response includes `experiment`, `parameters`, `objects`, `connections`, `uncertainties`, `warnings`, and `source_notes`. Gemini never calculates results; it only extracts the setup, and the backend normalizes it against the shared contract.

### Scene Contract

```json
{
  "schema_version": "1.0",
  "experiment": "projectile",
  "parameters": {
    "initialVelocity": 20,
    "angle": 45,
    "initialHeight": 0,
    "gravity": 9.81
  }
}
```

Canonical contracts live in `physics-engine/contracts/`:

- `experiments.json` — IDs, parameters, ranges, defaults, units
- `scene.schema.json` — confirmed scene JSON Schema
- `sample-scenes.json` — reference scenes

---

## Verification

Run these from the repository root:

```bash
node --test frontend/tests/engineBridge.test.js
npm test --prefix physics-engine
npm run build --prefix frontend
```

Run backend tests from `backend/` with the virtual environment active:

```bash
pytest -q
```

Backend tests mock Gemini and do not require an API key. Engine tests cover analytical checks, parameter boundaries, deterministic samples, canvas renderers, graphs, and playback. The frontend bridge test checks every dropdown experiment and backend sample against the engine.

---

## Troubleshooting

- **“Interpretation service is unavailable”** — start the FastAPI backend on port 8000, or use manual entry/sample scenes in the meantime.
- **“GEMINI_API_KEY is not configured”** — add a valid key to `backend/.env` and restart the backend.
- **Port 8000 or 5173 already in use** — stop the conflicting process or start Vite with a different `--port`.
- **Sketch rejected** — use a clearer PNG/JPG/WEBP/GIF under the configured size limit.
- **Unsupported diagram** — only the 11 listed experiments are supported; choose a matching experiment manually or use a sample scene.

---

## Project Team

**Tech-Trio** — frontend experience, Gemini interpretation backend, and deterministic physics engine.
