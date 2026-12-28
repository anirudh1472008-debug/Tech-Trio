# InkAlive frontend

A scroll-based React/Vite frontend. Upload a sketch, review the proposed experiment and values, then inspect a Three.js setup preview. React Three Fiber and Drei provide the interactive 3D scene. The physics solver and motion remain with Part 3.

## Run

From this folder:

```bash
npm install
npm run dev
```

Open the URL printed by Vite, usually <http://localhost:5173>. Use `npm run build` to check the production bundle. The old `python3 -m http.server` command does not build this React app.

## Test

1. Upload a PNG, JPG, WEBP, or GIF. The preview shows the image and filename.
2. Click **Interpret sketch**. The frontend sends multipart `POST /api/interpret` with the `image` file. If the backend is unavailable, the page explains that clearly.
3. Use **Try a sample scene** or Advanced JSON to test without Gemini. Scroll to Confirm setup. The experiment selector is here so the user can correct Gemini's choice.
4. Edit a value and click **Confirm setup**. Scroll to Explore. Drag to orbit the 3D view, scroll to zoom, and click an object.
5. Copy the confirmed JSON to test the Part 3 handoff. Try invalid JSON or zero mass to check validation.

## Integration contracts

`POST /api/interpret` should return `{ "ok": true, "scene": { "experiment": "projectile", "parameters": { ... }, "uncertainties": [] }, "warnings": [] }`. The frontend accepts the supplied camelCase parameter names and common snake_case aliases from the project brief. Missing numeric values use editable defaults and are labeled **Default · confirm value**. Gemini values are labeled **Read from sketch**.

On confirmation, the frontend dispatches:

```js
window.addEventListener('inkalive:scene-confirmed', event => {
  const scene = event.detail.scene;
  // Pass scene to Part 3.
});
```

`src/ScenePreview.jsx` renders static setup geometry. Part 3 can supply positions over time or replace the viewer within the Explore section. The preview does not calculate physics.
