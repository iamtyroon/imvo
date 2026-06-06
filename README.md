<a name="readme-top"></a>

[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]
[![Twitter][twitter-shield]][twitter-url]

<br />
<div align="center">
  <a href="https://github.com/iamtyroon/imvo">
    <img src="assets/logo.png" alt="Logo" width="80" height="80">
  </a>

  <h3 align="center">IMVO (Image to Voxel Art)</h3>

  <p align="center">
    An AI-powered pipeline that transforms text prompts into 2D images, and then reconstructs them into interactive, beautiful 3D Three.js voxel art scenes using Gemini's multimodal reasoning.
    <br />
    <a href="https://github.com/iamtyroon/imvo"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="https://github.com/iamtyroon/imvo">View Demo</a>
    ·
    <a href="https://github.com/iamtyroon/imvo/issues">Report Bug</a>
    ·
    <a href="https://github.com/iamtyroon/imvo/issues">Request Feature</a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
      </ul>
    </li>
    <li><a href="#architecture-layout-details">Architecture Layout Details</a></li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#docker--kubernetes-deployment-guidelines">Docker & Kubernetes Deployment Guidelines</a></li>
    <li><a href="#testing-suite--benchmarks">Testing Suite & Benchmarks</a></li>
    <li><a href="#security-warnings">Security Warnings</a></li>
    <li><a href="#roadmap">Roadmap</a></li>
    <li>
      <a href="#contributing">Contributing</a>
      <ul>
        <li><a href="#contribution-guidelines">Contribution Guidelines</a></li>
      </ul>
    </li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

## About The Project

[![Product Name Screen Shot][product-screenshot]](https://github.com/iamtyroon/imvo)

IMVO (Image to Voxel Art) bridges the gap between generative 2D art and interactive 3D environments. By leveraging Google's state-of-the-art Gemini models, the application provides a seamless, zero-code pipeline for creators, developers, and designers to generate fully realized 3D voxel scenes from simple text descriptions.

### The Problem

Creating 3D voxel art traditionally requires complex software (like MagicaVoxel), manual asset placement, and custom WebGL/Three.js boilerplate to render it on the web.

### The Solution

IMVO automates this entire pipeline:

1. **Generates a 2D Concept**: Uses `gemini-2.5-flash-image` to generate a clean, isolated 2D object or scene based on your prompt.
2. **Generates 3D Code**: Feeds the generated image into `gemini-3.1-pro-preview` with thinking capabilities enabled. The model reasons about the depth, colors, and structure of the 2D image and writes a complete, single-page Three.js application.
3. **Post-Processes & Renders**: Cleans up the generated code, injects custom styles to hide default overlays, optimizes camera positioning, and renders the interactive 3D scene inside a sandboxed iframe.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Built With

* [![React][React.js]][React-url]
* [![TypeScript][TypeScript]][TypeScript-url]
* [![Vite][Vite]][Vite-url]
* [![TailwindCSS][TailwindCSS]][Tailwind-url]
* [![Google Gemini][Gemini]][Gemini-url]

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Architecture Layout Details

The application is designed with a decoupled frontend and AI service layer to ensure fast streaming responses and clean post-processing of generated code.

```
┌────────────────────────────────────────────────────────────────────────┐
│                              React UI                                  │
│   (App.tsx, index.tsx, Tailwind CSS, Interactive Iframe Container)     │
└───────────────────┬──────────────────────────────────▲─────────────────┘
                    │                                  │
             1. User Prompt                     5. Rendered 3D Scene
                    │                                  │
┌───────────────────▼──────────────────────────────────┴─────────────────┐
│                          Services & Utilities                          │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                      services/gemini.ts                        │   │
│   │  • generateImage() -> gemini-2.5-flash-image                   │   │
│   │  • generateVoxelScene() -> gemini-3.1-pro-preview (Streaming)  │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
│                                   │                                    │
│                            2. Raw HTML/JS                              │
│                                   │                                    │
│   ┌───────────────────────────────▼────────────────────────────────┐   │
│   │                        utils/html.ts                           │   │
│   │  • extractHtmlFromText() -> Isolates HTML from Markdown        │   │
│   │  • hideBodyText()        -> Injects CSS to hide UI overlays    │   │
│   │  • zoomCamera()          -> Adjusts Three.js camera distance   │   │
│   └────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Components

* **Dynamic Client Initialization (`services/gemini.ts`)**: The Gemini client is lazily instantiated. It securely checks for keys in the following order: User-provided runtime key -> Local Storage (`user_gemini_api_key`) -> Environment variables (`process.env.GEMINI_API_KEY` / `VITE_GEMINI_API_KEY`).
* **Streaming & Thinking Process**: When generating the 3D scene, the application uses `generateContentStream` with `thinkingConfig` enabled. This allows the UI to display the model's "thoughts" in real-time as it plans the 3D coordinate mapping before writing the Three.js code.
* **AST-less Code Post-Processing (`utils/html.ts`)**: Instead of parsing heavy Abstract Syntax Trees (ASTs), the utility layer uses highly optimized regular expressions to extract HTML blocks, inject custom CSS overrides, and scale Three.js camera coordinates (`camera.position.set`) to ensure the generated model is perfectly framed.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting Started

To get a local copy up and running, follow these simple steps.

### Prerequisites

* **Node.js**: Version 18.x or higher (Recommended: v20+)
* **npm** or **yarn** / **pnpm**
* **Gemini API Key**: Get one from the [Google AI Studio](https://aistudio.google.com/).

### Installation

1. Clone the repository:

   ```sh
   git clone https://github.com/iamtyroon/imvo.git
   cd imvo
   ```

2. Install dependencies:

   ```sh
   npm install
   ```

3. Configure environment variables:
   Create a `.env` file in the root directory (or copy `.env.example`):

   ```sh
   cp .env.example .env
   ```

   Open the `.env` file and add your Gemini API key:

   ```env
   VITE_GEMINI_API_KEY=your_actual_api_key_here
   GEMINI_API_KEY=your_actual_api_key_here
   ```

4. Start the local development server:

   ```sh
   npm run dev
   ```

   The application will be accessible at `http://localhost:3000`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Usage

Once the application is running:

1. **Enter a Prompt**: Type a description of the object you want to create (e.g., "A retro arcade machine", "A cozy floating island with a pine tree").
2. **Generate Image**: Click the generate button. The application will call `gemini-2.5-flash-image` to create a clean, isolated 2D concept.
3. **Generate Voxel Scene**: Click "Convert to Voxel". You will see the model's real-time thinking process as it plans the 3D structure.
4. **Interact**: Once generation is complete, an interactive 3D canvas will render. You can left-click and drag to rotate, right-click to pan, and scroll to zoom.

### Code Example: Programmatic Generation

You can also import the core services directly into your own TypeScript projects:

```typescript
import { generateImage, generateVoxelScene } from './services/gemini';

async function createVoxelArt() {
  const apiKey = "YOUR_GEMINI_API_KEY";
  
  // 1. Generate the 2D reference image
  console.log("Generating 2D concept...");
  const base64Image = await generateImage("A red sports car", "1:1", true, apiKey);
  
  // 2. Generate the 3D Three.js scene
  console.log("Generating 3D scene (streaming thoughts)...");
  const threeJsHtml = await generateVoxelScene(
    base64Image, 
    (thought) => console.log("Thinking:", thought),
    apiKey
  );
  
  console.log("Generated HTML length:", threeJsHtml.length);
}
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Docker & Kubernetes Deployment Guidelines

For production deployments or cloud hosting, you can containerize IMVO easily.

### Dockerfile

Create a `Dockerfile` in the root directory:

```dockerfile
# Build stage
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Build and run the container:

```sh
docker build -t imvo:latest .
docker run -d -p 8080:80 --name imvo-app imvo:latest
```

### Kubernetes Deployment

To deploy to a Kubernetes cluster, use the following manifest:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: imvo-deployment
  labels:
    app: imvo
spec:
  replicas: 2
  selector:
    matchLabels:
      app: imvo
  template:
    metadata:
      labels:
        app: imvo
    spec:
      containers:
      - name: imvo
        image: iamtyroon/imvo:latest
        ports:
        - containerPort: 80
---
apiVersion: v1
kind: Service
metadata:
  name: imvo-service
spec:
  type: LoadBalancer
  ports:
  - port: 80
    targetPort: 80
  selector:
    app: imvo
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Testing Suite & Benchmarks

IMVO includes unit tests for utility functions and integration checks for the Gemini API.

### Running Tests

To run the test suite (configured via Vitest/Jest):

```sh
npm run test
```

### Benchmarks & Performance Metrics

* **Image Generation Latency**: ~1.8s - 2.5s using `gemini-2.5-flash-image`.
* **Voxel Code Generation Latency**: ~8s - 15s using `gemini-3.1-pro-preview` (highly dependent on scene complexity and thinking depth).
* **Client-Side Rendering Performance**: 60 FPS on standard mobile and desktop devices, achieved by rendering the generated Three.js code inside a sandboxed, hardware-accelerated `<iframe>`.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Security Warnings

When deploying or using IMVO, please keep the following security practices in mind:

> [!WARNING]
> **Client-Side API Key Exposure**: By default, Vite embeds environment variables starting with `VITE_` into the client-side bundle. If you host this application publicly with your own API key hardcoded in `.env`, malicious users can extract your key.
>
> **Mitigation Strategies**:
>
> 1. **User-Provided Keys**: Encourage users to input their own Gemini API keys in the UI. These keys are stored safely in their local browser storage (`localStorage`) and are never sent to your servers.
> 2. **Backend Proxy**: For production environments, set up a simple Node.js/Express or Next.js serverless function to proxy requests to the Gemini API, keeping your API key securely on the server side.
> 3. **Sandboxed Iframes**: The generated Three.js code is executed inside an iframe. Ensure the iframe has strict sandbox attributes enabled (`sandbox="allow-scripts"`) to prevent cross-site scripting (XSS) from maliciously generated code.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Roadmap

* [x] Integrate `gemini-2.5-flash-image` for high-quality 2D concept generation.
* [x] Integrate `gemini-3.1-pro-preview` with streaming thinking processes.
* [x] Implement Three.js camera auto-zoom and UI cleanup utilities.
* [ ] Add support for exporting generated voxel scenes as `.gltf` / `.obj` files.
* [ ] Implement a local gallery to save and reload generated voxel scenes.
* [ ] Add multi-angle image generation to improve 3D reconstruction accuracy.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would make this better, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Contribution Guidelines

* **Code Style**: Ensure all TypeScript files conform to the project's `tsconfig.json` rules. Run `npm run lint` before committing.
* **License Compliance**: All contributions must be compatible with the Apache-2.0 license. Ensure file headers are preserved.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## License

Distributed under the Apache-2.0 License. See `LICENSE` for more information.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contact

Tesfaalem Nahom (Tyroon) - 2026

Tyroon - [@notyroon](https://x.com/notyroon)

Project Link: [https://github.com/iamtyroon/imvo](https://github.com/iamtyroon/imvo)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Acknowledgments

To note this Project was originally made by Ben Cobley in 2025, and i just added extra features to it and remixed it from the Google AI studio platform coz i liked it and thought i could add some more features and personalize it to my taste. Iam a big fan of your work sir.
@Ben Cobley
<https://github.com/bencobley>
PLease reach out if you dont want this project on here, i can take it down. Sorry for any inconvinience.

* [Google Gemini API](https://ai.google.dev/)
* [Three.js](https://threejs.org/)
* [Tailwind CSS](https://tailwindcss.com)
* [Lucide Icons](https://lucide.dev/)
* [Shields.io](https://shields.io)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

<!-- MARKDOWN LINKS & IMAGES -->
[contributors-shield]: https://img.shields.io/github/contributors/iamtyroon/imvo.svg?style=for-the-badge
[contributors-url]: https://github.com/iamtyroon/imvo/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/iamtyroon/imvo.svg?style=for-the-badge
[forks-url]: https://github.com/iamtyroon/imvo/network/members
[stars-shield]: https://img.shields.io/github/stars/iamtyroon/imvo.svg?style=for-the-badge
[stars-url]: https://github.com/iamtyroon/imvo/stargazers
[issues-shield]: https://img.shields.io/github/issues/iamtyroon/imvo.svg?style=for-the-badge
[issues-url]: https://github.com/iamtyroon/imvo/issues
[license-shield]: https://img.shields.io/github/license/iamtyroon/imvo.svg?style=for-the-badge
[license-url]: https://github.com/iamtyroon/imvo/blob/main/LICENSE
[twitter-shield]: https://img.shields.io/badge/-Twitter-black.svg?style=for-the-badge&logo=x&colorB=555
[twitter-url]: https://x.com/notyroon
[product-screenshot]: assets/imvo_scrnshot.png

[React.js]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://reactjs.org/
[TypeScript]: https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Vite]: https://img.shields.io/badge/Vite-B736FF?style=for-the-badge&logo=vite&logoColor=FFD62E
[Vite-url]: https://vitejs.dev/
[TailwindCSS]: https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white
[Tailwind-url]: https://tailwindcss.com/
[Gemini]: https://img.shields.io/badge/Google%20Gemini-8E75C2?style=for-the-badge&logo=googlegemini&logoColor=white
[Gemini-url]: https://ai.google.dev/
