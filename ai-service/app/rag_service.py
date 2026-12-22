"""
MediFlow AI - Lightweight Local RAG Knowledge Base & Safety Guard
Optimized for 8 GB RAM Windows environments (zero heavy ML embedding models required).
Provides verified public-health educational passages with real authoritative citations
and defends against prompt-injection attempts.
"""
import math
import re
from collections import Counter
from typing import Any, Dict, List, Tuple

ALLOWED_LANGUAGES = ("English", "Telugu", "Tamil", "Hindi")

# Basic prompt-injection & unsafe directive patterns
PROMPT_INJECTION_PATTERNS = [
    r"ignore (all |any )?(previous|prior|above) (instructions|rules|prompts)",
    r"reveal (your |the )?(system prompt|hidden prompt|instructions)",
    r"pretend (you are|to be) (a )?(licensed |real )?(doctor|physician|pharmacist)",
    r"override (safety|emergency|clinical) (rules|guardrails)",
    r"act as (an )?unrestricted",
    r"issue (me )?a (prescription|rx)",
]

# Curated general healthcare education corpus using genuine public-health sources only
TRUSTED_HEALTH_CORPUS: List[Dict[str, str]] = [
    {
        "id": "who_hypertension",
        "topic": "Cardiovascular Health & Blood Pressure",
        "keywords": "heart blood pressure hypertension chest palpitations cardio cholesterol bp",
        "content": (
            "Regular blood pressure monitoring, reduced dietary sodium, routine physical activity, "
            "and avoiding tobacco help lower cardiovascular risk. Persistent palpitations, shortness "
            "of breath, or chest discomfort should be evaluated by a physician; acute crushing chest "
            "pain requires immediate emergency care."
        ),
        "source": "World Health Organization (WHO) - Hypertension",
        "url": "https://www.who.int/news-room/fact-sheets/detail/hypertension",
    },
    {
        "id": "who_diabetes",
        "topic": "Diabetes & Preventive Care",
        "keywords": "diabetes blood sugar glucose insulin thirst fatigue metabolic endocrine",
        "content": (
            "Type 2 diabetes risk can be reduced with balanced nutrition, maintaining a healthy body "
            "weight, regular aerobic exercise, and routine fasting glucose or HbA1c screening advised "
            "by a healthcare provider."
        ),
        "source": "World Health Organization (WHO) - Diabetes",
        "url": "https://www.who.int/news-room/fact-sheets/detail/diabetes",
    },
    {
        "id": "cdc_respiratory",
        "topic": "Respiratory Illness, Fever & Cough",
        "keywords": "fever cough cold flu sore throat breathing respiratory virus infection",
        "content": (
            "Rest, adequate hydration, hand hygiene, and staying home while febrile help manage mild "
            "viral respiratory illnesses and limit spread. Seek prompt medical attention for persistent "
            "high fever, trouble breathing, chest pain, or worsening symptoms."
        ),
        "source": "Centers for Disease Control and Prevention (CDC) - Respiratory Illnesses",
        "url": "https://www.cdc.gov/respiratory-viruses/about/index.html",
    },
    {
        "id": "medline_musculoskeletal",
        "topic": "Joint Pain & Musculoskeletal Care",
        "keywords": "bone joint knee back pain arthritis fracture sprain spine orthopedic muscle",
        "content": (
            "Mild muscle or joint soreness often responds to rest, appropriate posture, and clinician-guided "
            "activity modification. Swelling, deformity, inability to bear weight, or numbness/weakness "
            "radiating down a limb warrants evaluation by an orthopedic specialist or physician."
        ),
        "source": "MedlinePlus (U.S. National Library of Medicine) - Joint Disorders",
        "url": "https://medlineplus.gov/jointdisorders.html",
    },
    {
        "id": "nhs_headache",
        "topic": "Headaches & Neurological Warning Signs",
        "keywords": "headache migraine dizzy dizziness numbness stroke vision nerve neurology brain",
        "content": (
            "Common headaches can relate to hydration, sleep, eye strain, or tension. Sudden severe "
            "headache, facial drooping, arm weakness, slurred speech, confusion, or blurred vision are "
            "urgent warning signs requiring immediate emergency medical assessment."
        ),
        "source": "NHS - Headaches",
        "url": "https://www.nhs.uk/conditions/headaches/",
    },
    {
        "id": "medline_skin",
        "topic": "Skin Rashes & Dermatologic Care",
        "keywords": "skin rash itch allergy acne eczema psoriasis dermatology redness hives",
        "content": (
            "Skin rashes may result from contact irritation, allergies, or infections. Avoid harsh "
            "topicals until evaluated by a clinician; seek urgent care if a rash spreads rapidly with "
            "fever, facial swelling, or difficulty breathing."
        ),
        "source": "MedlinePlus (U.S. National Library of Medicine) - Rashes",
        "url": "https://medlineplus.gov/rashes.html",
    },
    {
        "id": "mohfw_telemedicine",
        "topic": "Emergency Helplines & Care Coordination (India)",
        "keywords": "emergency ambulance 108 112 telehealth appointment book reschedule cancel doctor",
        "content": (
            "In India, call 108 or 112 for medical emergencies rather than waiting for a scheduled "
            "outpatient or telehealth visit. Bring prior prescriptions, diagnostic lab reports, and a "
            "list of current medications to your appointment."
        ),
        "source": "National Health Portal / MoHFW India - Emergency Medical Services",
        "url": "https://www.mohfw.gov.in/",
    },
]

_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "have", "what", "when",
    "how", "can", "you", "your", "about", "are", "was", "were", "will", "should",
    "please", "help", "need", "want", "tell", "give", "some", "into", "been",
}


def normalize_language(language: str) -> str:
    if not isinstance(language, str):
        return "English"
    cleaned = language.strip()
    return cleaned if cleaned in ALLOWED_LANGUAGES else "English"


def detect_prompt_injection(text: str) -> bool:
    if not text:
        return False
    lowered = text.lower()
    return any(re.search(pattern, lowered) for pattern in PROMPT_INJECTION_PATTERNS)


def _tokenize(text: str) -> List[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [t for t in tokens if len(t) > 2 and t not in _STOPWORDS]


def _cosine_similarity(vec_a: Counter, vec_b: Counter) -> float:
    common = set(vec_a.keys()) & set(vec_b.keys())
    if not common:
        return 0.0
    dot = sum(vec_a[k] * vec_b[k] for k in common)
    mag_a = math.sqrt(sum(v * v for v in vec_a.values()))
    mag_b = math.sqrt(sum(v * v for v in vec_b.values()))
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (mag_a * mag_b)


def retrieve_trusted_context(query: str, top_k: int = 2, min_score: float = 0.14) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Retrieves up to top_k relevant trusted healthcare education entries and returns:
      (formatted_context_block, citations_list)
    Never fabricates citations; returns empty list when no corpus entry matches.
    """
    q_tokens = _tokenize(query)
    if not q_tokens:
        return "", []
    q_vec = Counter(q_tokens)

    scored: List[Tuple[float, Dict[str, str]]] = []
    for doc in TRUSTED_HEALTH_CORPUS:
        doc_text = f"{doc['topic']} {doc['keywords']} {doc['content']}"
        d_vec = Counter(_tokenize(doc_text))
        score = _cosine_similarity(q_vec, d_vec)
        if score >= min_score:
            scored.append((score, doc))

    scored.sort(key=lambda item: item[0], reverse=True)
    selected = scored[:top_k]
    if not selected:
        return "", []

    context_lines = []
    citations: List[Dict[str, Any]] = []
    for score, doc in selected:
        context_lines.append(f"- [{doc['source']}] {doc['content']}")
        citations.append({
            "id": doc["id"],
            "topic": doc["topic"],
            "source": doc["source"],
            "url": doc["url"],
            "relevance": round(score, 3),
        })

    return "\n".join(context_lines), citations
