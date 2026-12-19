# Kathaverse Studio

Turn a story idea into a short illustrated animation. Choose a visual direction and language, shape the story and characters, add dialogue, preview scenes, then render and share the film.

## Try it

- **Live studio:** [Open Kathaverse](https://kathaverse-studio-a7x3rr.v2.appdeploy.ai/)
- **Project overview:** [Open the project page](https://uddheshya.github.io/kathaverse-studio-site/)

The hosted studio includes a browser-based illustrated video workflow with English and Hindi dialogue. Rendering options depend on the selected provider and available hardware. The optional Wan worker needs a separate CUDA GPU and is not included in the hosted deployment.

The source also includes a continuous cinematic dashboard, scroll-linked scene navigation, a live creative monitor, scene timeline, character reference panel, selectable camera direction, prompt-first local storyboards, and an English/Hindi interface toggle. AI story planning keeps the requested cast and scene order in view. Copy and Share create the public link directly; the interface explains that anyone with the link can watch and download the film.

## Project layout

- `src/` contains the Vite interface, story planning, illustrated scene rendering, narration and video export.
- `backend/` contains the AppDeploy endpoints for story generation, studio workflows and shared films.
- `gpu-worker/` contains an optional self-hosted Wan 2.2 video worker and its training starter files.
- `tests/` contains scene-planning test cases.
- `public/licenses/` and `THIRD_PARTY_NOTICES.md` record bundled library licenses.

## Run and deploy

This project uses the AppDeploy runtime for its backend and `@appdeploy/sdk`. The frontend sends same-origin `/__mock` requests through `src/transport.js`, so the source can build without the private client package. Run and deploy the full studio through an AppDeploy project with the backend SDK available. The browser-only development server does not provide the hosted story-generation and sharing backend by itself.

The optional GPU worker has its own hardware and setup notes in [`gpu-worker/README.md`](gpu-worker/README.md). It requires a compatible Linux CUDA machine and is not needed to try the hosted illustrated-video workflow.

## Main technologies

JavaScript, TypeScript, Vite, CSS, AppDeploy, Mediabunny, eSpeak NG and an optional Python Wan 2.2 worker.

## License notes

Third-party components retain their own licenses. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and the license files in `public/licenses/` before redistributing bundled components.
