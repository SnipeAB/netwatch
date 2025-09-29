# 🌐 NetWatch

**NetWatch** is a full-stack app (React + Node/Express) for discovering and monitoring devices on your network.  
Easily check device **status, CPU, and GPU usage** — starting with sample data, ready to be extended with real discovery logic.

---

## 📂 Project Structure
- **server/** → Express + TypeScript API (port **4000**)  
- **client/** → Vite + React + TypeScript UI (port **5173**)  

---

## ⚡ Development

Start both servers together:
```bash
npm run dev
```
➡️ Opens the client at [http://localhost:5173](http://localhost:5173)  
(API proxied to [http://localhost:4000](http://localhost:4000))

Or run separately:
```bash
npm run dev:server   # API only
npm run dev:client   # Client only
```

---

## 📦 Build
Build both client + server:
```bash
npm run build
```

---

## 🔌 API Endpoints

- `GET /api/health` → `{ status, time }`  
- `GET /api/devices` → `[ { id, name, status, cpu, gpu } ]` *(currently stubbed)*  

---

## 🚀 Roadmap / Next Steps

- 🔍 **Network discovery**: ARP scan, ping sweep, SNMP (where available)  
- 🖥 **Metrics collection**: CPU/GPU usage via agent or APIs  
- 💾 **Persistence**: store device list & periodic refresh  

---

## 🛠 Tech Stack
- **Frontend**: React, Vite, TypeScript  
- **Backend**: Node.js, Express, TypeScript  

---

> ✨ *NetWatch is in its early stage — contributions, ideas, and feedback are welcome!*

