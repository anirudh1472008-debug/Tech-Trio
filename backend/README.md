# InkAlive — Scene Interpretation Backend (Part 2)

FastAPI + Google GenAI (`google-genai`) backend that converts hand-drawn physics sketches into the team's 12-experiment camelCase JSON format. Gemini interprets the diagram only — it never calculates trajectories, forces, or final answers.

## 1. Where to Put Your Gemini API Key

Create **`D:\Hack to win_2026\Tech-Trio\backend\.env`** with:

```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
MAX_IMAGE_MB=8
MAX_IMAGE_DIMENSION=1536
GEMINI_TIMEOUT_SECONDS=25
GEMINI_MAX_RETRIES=1
CACHE_TTL_SECONDS=1800
CACHE_MAX_ITEMS=100
CORS_ORIGINS=*
```

Get a key from [Google AI Studio](https://aistudio.google.com/apikey). `.env` is already in `.gitignore`, and the key stays strictly server-side.

## 2. Install & Run

From `D:\Hack to win_2026\Tech-Trio\backend`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -v
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive Swagger docs: `http://localhost:8000/docs`

## 3. Supported Experiments & `parameters` Keys (SI Units Internally)

| Experiment | `parameters` keys |
| --- | --- |
| `projectile` | `initialVelocity`, `angle`, `initialHeight`, `gravity` |
| `pulley` | `mass1`, `mass2`, `gravity` |
| `inclined_plane` | `mass`, `angle`, `frictionCoefficient`, `initialVelocity`, `gravity` |
| `spring` | `mass`, `springConstant`, `displacement`, `initialVelocity`, `damping` |
| `pendulum` | `mass`, `length`, `initialAngle`, `gravity`, `damping` |
| `collision` | `mass1`, `mass2`, `velocity1`, `velocity2`, `restitution` |
| `free_fall` | `height`, `mass`, `initialVelocity`, `gravity` |
| `circular_motion` | `mass`, `radius`, `angularVelocity` |
| `horizontal_motion` | `mass`, `appliedForce`, `frictionCoefficient`, `initialVelocity`, `gravity` |
| `lever` | `effortForce`, `effortArm`, `loadForce`, `loadArm` |
| `connected_blocks` | `mass1`, `mass2`, `appliedForce`, `frictionCoefficient`, `gravity` |
| `pulley_incline` | `inclinedMass`, `hangingMass`, `angle`, `frictionCoefficient`, `gravity` |

## 4. Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{"ok": true, "service": "inkalive-api"}` |
| `GET` | `/api/experiments` | Lists all 12 supported experiments |
| `GET` | `/api/samples` | Lists available local sample scene JSONs |
| `GET` | `/api/samples/{experiment}` | Returns a sample scene JSON (matching team format) |
| `POST` | `/api/interpret` | Multipart: `image` (required), `experiment_hint` (`auto` or experiment name), `known_values` (optional JSON string) |

## 5. Error Format

All errors return:

```json
{
  "ok": false,
  "error": {
    "code": "MODEL_RATE_LIMIT",
    "message": "Interpretation is temporarily unavailable. Try a sample sketch or retry shortly."
  }
}
```

Codes: `INVALID_IMAGE`, `IMAGE_TOO_LARGE`, `UNSUPPORTED_EXPERIMENT`, `MODEL_RATE_LIMIT`, `MODEL_TIMEOUT`, `MODEL_BAD_RESPONSE`, `SERVER_ERROR`.
