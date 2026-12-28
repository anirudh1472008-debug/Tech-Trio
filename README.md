# InkAlive

A sketch-to-simulation lab with a React frontend, Gemini interpretation backend, and local physics engine. The same **11 experiments** are available in the Confirm dropdown, Gemini interpretation, sample scenes, and simulation page:

- Pulley, projectile, free fall, inclined plane, pendulum, spring–mass, collision, circular motion
- Waves, refraction, DC circuit

The shared model IDs and parameter ranges live in `physics-engine/contracts/experiments.json`.

## Run

In one terminal, start the backend:

```bash
cd ~/Tech-Trio/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` containing `GEMINI_API_KEY=your_key_here`, then:

```bash
chmod 600 .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal:

```bash
cd ~/Tech-Trio
npm ci
npm run dev
```

Open the URL Vite prints, usually <http://localhost:5173>. Vite proxies `/api` to the backend on port 8000. **Enter values manually** and **Try a sample scene** work without the API key. Confirming the setup opens `physics-engine/index.html` with the selected scene loaded.

## Check

```bash
node --test tests/engineBridge.test.js
npm test --prefix physics-engine
npm run build
```

From `backend` with the virtual environment active, run `pytest -q`. The tests mock Gemini and do not need an API key.

Unclear sketch values stay unset in the backend response. The Confirm screen fills editable engine defaults and marks which values were read from the sketch. Gemini identifies a supported setup; the physics engine computes the results locally.
