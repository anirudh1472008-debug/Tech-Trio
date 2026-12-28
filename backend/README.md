# InkAlive Gemini interpretation backend

The FastAPI backend reads a physics sketch and returns a proposed scene for the **same 11 experiments** available in `physics-engine`. Experiment names, parameter names, ranges, and sample values come from `physics-engine/contracts/experiments.json`.

## Configure and run

From `Tech-Trio/backend` on Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` with `GEMINI_API_KEY=your_key_here`, then run:

```bash
chmod 600 .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Keep `.env` private. The frontend Vite server proxies `/api` to port 8000. Open <http://127.0.0.1:8000/docs> for the API explorer.

## Endpoints

- `GET /api/health` checks the service.
- `GET /api/experiments` lists the 11 supported experiment IDs.
- `GET /api/samples` and `GET /api/samples/{experiment}` return local scene samples.
- `POST /api/interpret` accepts multipart `image`, optional `experiment_hint` (default `auto`), and optional JSON-string `known_values`.

The response has `experiment`, `parameters`, `objects`, `connections`, `uncertainties`, `warnings`, and `source_notes`. Parameters that are not readable remain `null` unless a safe default is defined. The Confirm screen fills those with editable engine defaults and labels their origin. Gemini does not calculate the simulation.

Run offline checks with `pytest -q` from `backend` (the key is not needed for tests).
