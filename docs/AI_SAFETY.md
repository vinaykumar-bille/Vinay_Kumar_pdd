# MediFlow AI — AI Safety, Privacy & RAG Policy

## Capabilities & Boundaries

- MediFlow AI combines deterministic NLP red-flag triage, a lightweight local **RAG** corpus (`ai-service/app/rag_service.py`), and local **Ollama (`llama3.2:3b`)** inference.
- Supported languages: **English**, **Telugu (తెలుగు)**, **Tamil (தமிழ்)**, and **Hindi (हिन्दी)**. Unsupported language inputs safely default to English.

## Safety Controls Implemented

1. **Prompt-Injection & Prescription Guard:** `detect_prompt_injection()` blocks attempts to override safety rules, reveal system prompts, or issue prescriptions (`action: "SAFETY_REFUSAL"`).
2. **Deterministic Emergency Override:** Life-threatening symptoms trigger immediate `CRITICAL_EMERGENCY` instructions (`108` / `112` in India, `911` in US) before any LLM call runs.
3. **Trusted Public-Health Citations Only:** `retrieve_trusted_context()` pulls educational context strictly from verified WHO, CDC, NHS, MedlinePlus, and MoHFW India entries. When no entry matches, `citations` is returned as `[]` rather than fabricated.
4. **Non-Diagnostic Disclaimer:** Every AI response explicitly states it provides informational/coordination guidance, not medical diagnosis or prescriptions.
5. **Explicit Fallback Identification:** When Ollama is offline or times out, responses identify `source: "CLINICAL_RULE_FALLBACK"`.
6. **Privacy-Preserving Logging:** Python logs record message length and latency only — never user prompts, patient records, or auth tokens.

## Limitations

- Not clinically validated or approved as a medical device.
- Automated tests use mocked Ollama HTTP responses; live model behavior requires ongoing review by qualified healthcare professionals.
