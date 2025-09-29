# NetWatch

A React + Node/Express app to list network devices and show basic info (online status, CPU/GPU usage). Initial version returns sample data; replace with discovery logic later.

## Structure
- server: Express + TypeScript API (port 4000)
- client: Vite React TypeScript UI (port 5173)

## Development

- Start both dev servers:
  - npm run dev
  - Opens client at http://localhost:5173 (API proxied to http://localhost:4000)

- Start only the API:
  - npm run dev:server

- Start only the client:
  - npm run dev:client

## Build
- Build both:
  - npm run build

## API
- GET /api/health -> { status, time }
- GET /api/devices -> array of devices (stubbed)

## Next steps
- Implement network discovery (ARP scan, ping sweep, SNMP where available)
- Collect CPU/GPU metrics via agent or remote APIs where possible
- Persist device list and periodic refresh
