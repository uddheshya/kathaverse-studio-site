# Kathaverse Studio

Create a short illustrated story film from a prompt. Shape the story, characters, scenes and dialogue, then preview and render the result in the browser.

## Try it

- **Live studio:** [Open Kathaverse](https://kathaverse-studio-a7x3rr.v2.appdeploy.ai/)
- **Project page:** [View the GitHub Pages site](https://uddheshya.github.io/kathaverse-studio-site/)

The free browser renderer creates illustrated 2D scenes with synthetic English or Hindi voices. Rendering can take time, and details may differ from the prompt. The optional Wan video worker needs a separate Linux machine with a compatible CUDA GPU. It is not part of the hosted free setup.

## What is in this repository

- `index.html`, `styles.css` and `sitemap.xml` power the public project page on GitHub Pages.
- [`studio-source/`](studio-source/) contains the Kathaverse application, AppDeploy backend, scene-planning tests and optional GPU worker.
- [`studio-source/README.md`](studio-source/README.md) describes the app source and its runtime requirements.

## App overview

The studio guides a creator through visual style, language and duration, then accepts a story prompt and character dialogue. Story Review includes an editable scene timeline, a character reference panel, per-scene camera direction and a playable storyboard preview. The free local planner preserves the prompt and written dialogue, including common Hindi and Hinglish scene cues.

The frontend uses JavaScript, TypeScript, Vite, CSS, Mediabunny and eSpeak NG. The backend uses AppDeploy runtime APIs for story-generation routes and shared-film storage. The optional GPU worker uses Python and Wan 2.2.

## Run and deployment

The project page is plain HTML and CSS. Open `index.html` locally to preview it. GitHub Pages publishes the repository root from the `main` branch.

The studio source depends on AppDeploy's `@appdeploy/client` and `@appdeploy/sdk` runtime modules. Use an AppDeploy project to run and deploy the full studio. See [`studio-source/README.md`](studio-source/README.md) for details.

## Third-party components

See [`studio-source/THIRD_PARTY_NOTICES.md`](studio-source/THIRD_PARTY_NOTICES.md) and the license files under `studio-source/public/licenses/` before redistributing bundled components.
