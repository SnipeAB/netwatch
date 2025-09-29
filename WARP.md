# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

Project overview
- Monorepo with two Node/TypeScript apps:
  - server: Express API (default port 4000)
  - client: Vite React TypeScript UI (default port 5173; proxies /api to the server in dev)
- Current API routes: GET /api/health, GET /api/devices (stubbed data)

Commands
- Install dependencies
  - Root (for tooling):
    - npm install
  - Server:
    - npm --prefix server install
  - Client:
    - npm --prefix client install

- Development
  - Start both (client + server):
    - npm run dev
  - Start only the API:
    - npm run dev:server
  - Start only the client:
    - npm run dev:client
  - Open client: http://localhost:5173 (requests to /api are proxied to http://localhost:4000)

- Build
  - Build both apps:
    - npm run build

- Run (after build)
  - Start API (serves only the API):
    - npm start
  - Preview built client (static preview server):
    - npm --prefix client run preview

- Lint
  - Client (ESLint with typescript-eslint, React hooks):
    - npm --prefix client run lint

- Tests
  - No test suite is configured in this repo.

High-level architecture and data flow
- Client (Vite React TS)
  - Entry: client/src/main.tsx mounts <App />
  - App loads devices via fetch('/api/devices') and renders a table (name, IP, MAC, status, CPU%, GPU%).
  - Vite dev server proxy forwards /api/* to the backend (see client/vite.config.ts). This removes the need to hardcode API origin in dev and avoids CORS issues while developing.

- Server (Express + TypeScript)
  - Entry: server/src/index.ts
  - Middleware: cors(), express.json()
  - Routes:
    - GET /api/health -> { status: 'ok', time: ISOString }
    - GET /api/devices -> returns a temporary stubbed list (replace with discovery logic later)
  - Port resolution: PORT env var or 4000.
  - Dev: ts-node-dev with auto-reload.
  - Build: tsc compiles to dist/; start runs node dist/index.js.

Notable configurations
- client/vite.config.ts
  - Proxies /api to http://localhost:4000 during development.
- client/tsconfig.json uses project references to tsconfig.app.json and tsconfig.node.json; tsconfig.app.json is strict and noEmit (bundler mode via Vite).
- client/eslint.config.js enables recommended rules from eslint, typescript-eslint, react hooks, and react-refresh; ignores dist.
- server/tsconfig.json outputs compiled JS to dist/ and targets ES2020 with strict type-checking.

Operational notes
- The client depends on the server at runtime (for /api/*). In development the Vite proxy handles this; for any production deployment, ensure the API origin is reachable and consider serving the built client separately (the API does not currently serve the client build).
- The API returns stubbed device data; replace /api/devices implementation when adding real network discovery.
