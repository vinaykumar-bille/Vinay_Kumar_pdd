# MediFlow AI — Deployment Guide (Staging & Production Preparation)

> **Do not deploy publicly or attach real patient data until security audit items, legal review, and live MongoDB Atlas verification are approved.**

## Recommended Architecture

| Component | Target Host | Config File |
|---|---|---|
| Web Frontend | Vercel (HTTPS, SPA routing) | [web/vercel.json](file:///c:/Users/Admin/Downloads/VINAY APP/web/vercel.json) |
| Backend API | Render / Railway (Node.js 22 LTS) | [render.yaml](file:///c:/Users/Admin/Downloads/VINAY APP/render.yaml) |
| AI Service | Render / Railway / Dedicated VM (Python 3.11) | [render.yaml](file:///c:/Users/Admin/Downloads/VINAY APP/render.yaml) |
| Database | MongoDB Atlas (M10+ for backups/PITR) | `MONGODB_URI` env var |
| Ollama (`llama3.2:3b`) | Dedicated VM / local workstation | `OLLAMA_URL` env var (do not deploy on serverless) |

## Required Production Environment Variables

### Backend (`backend/`)
- `NODE_ENV=production`
- `PORT=5000`
- `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<db>`
- `JWT_SECRET=<minimum 32-char random CSPRNG secret>`
- `ALLOWED_ORIGINS=https://your-domain.example,https://www.your-domain.example`
- `AI_SERVICE_URL=https://your-ai-service.example`

### Web (`web/`)
- `VITE_API_URL=https://your-api-domain.example/api`
- `VITE_DEMO_MODE=false`

### Mobile (`mobile/`)
- `EXPO_PUBLIC_API_URL=https://your-api-domain.example/api`
- `EXPO_PUBLIC_DEMO_MODE=false`

### AI Service (`ai-service/`)
- `OLLAMA_URL=http://<ollama-host>:11434`
- `OLLAMA_MODEL=llama3.2:3b`
- `OLLAMA_TIMEOUT_SECONDS=30`

## Windows PowerShell Local Startup

```powershell
# Terminal 1: Backend API
npm run backend

# Terminal 2: Web Frontend
npm run web

# Terminal 3: Python AI Service (optional if testing AI)
npm run ai

# Terminal 4: Mobile (Expo Go)
npm run mobile
```

## Pre-Deployment Checklist

1. Verify `GET /api/health` returns `database.connected: true` and `database.mode: "MONGODB_ATLAS"`.
2. Confirm `ALLOWED_ORIGINS` contains only HTTPS production domains.
3. Confirm `VITE_DEMO_MODE=false` and `EXPO_PUBLIC_DEMO_MODE=false`.
4. Confirm `POST /api/seed/reset` returns `403` in production.
5. Verify custom domain DNS, TLS certificates, `/privacy-policy`, `/terms-and-conditions`, and favicon.
