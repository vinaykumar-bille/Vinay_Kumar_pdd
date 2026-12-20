# MediFlow AI — System Architecture

```mermaid
flowchart LR
  Web["Web App (React 18 + Vite + Tailwind)"] -->|HTTPS / JWT + Socket.IO| API["Node.js / Express API (:5000)"]
  Mobile["Android App (Expo / React Native)"] -->|HTTPS / JWT + Socket.IO| API
  API --> DB["MongoDB Atlas (Mongoose)"]
  API -->|Internal HTTP| AI["Python FastAPI AI Service (:8000)"]
  AI --> RAG["Local Trusted Health RAG (WHO/CDC/NHS/MedlinePlus/MoHFW)"]
  AI --> Ollama["Ollama Local LLM (llama3.2:3b :11434)"]
```

## Components

- **Web Frontend (`web/`):** React 18, Vite 5 (code-split chunks), Tailwind CSS (Navy `#15324F`, Teal `#087F8C`, White `#FFFFFF`), Lucide icons.
- **Mobile Application (`mobile/`):** React Native `0.88.2`, Expo SDK `58` (`~58.1.4`), React `19.3.0`, TypeScript `~6.0.3`, `expo-secure-store`. Connects to the shared backend API via `EXPO_PUBLIC_API_URL`.
- **Backend API (`backend/`):** Express 4, Socket.IO 4 (JWT-authenticated rooms), Mongoose 8, bcryptjs, jsonwebtoken, express-rate-limit.
- **AI Microservice (`ai-service/`):** Python 3.11, FastAPI, deterministic emergency NLP triage, 7-day demand forecasting, lightweight cosine-similarity RAG (`rag_service.py`), Ollama HTTP client (`ollama_service.py`).
