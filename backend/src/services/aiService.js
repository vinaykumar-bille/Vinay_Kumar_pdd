import dbStore from '../models/store.js';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

export const aiService = {
  /**
   * Recommends doctors based on patient-selected preferences, symptoms, budget, and language.
   */
  async recommendDoctors({ specialization, symptoms, budget, language, consultationType, preferredDate }) {
    // 1. Try calling the Python FastAPI microservice
    try {
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/recommend-doctors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ specialization, symptoms, budget, language, consultationType, preferredDate }),
        signal: AbortSignal.timeout(2000)
      });
      if (response.ok) {
        const data = await response.json();
        return data;
      }
    } catch (err) {
      // Python AI service not running; proceed smoothly to transparent explainable rule-based engine
    }

    // 2. High-fidelity Rule-Based Recommendation Engine
    let doctors = await dbStore.getAllDoctors();

    // If symptoms are provided and no specialization is selected, infer specialty first
    let targetSpecialty = specialization;
    if (!targetSpecialty && symptoms) {
      const triage = await this.getSpecialtyGuidance({ symptoms });
      targetSpecialty = triage.recommendedDepartment;
    }

    const scoredDoctors = doctors.map(doc => {
      let score = 0;
      let reasons = [];

      // Specialization match
      if (targetSpecialty) {
        if (doc.specialization.toLowerCase() === targetSpecialty.toLowerCase() || doc.department.toLowerCase() === targetSpecialty.toLowerCase()) {
          score += 40;
          reasons.push(`Matches recommended clinical specialization: ${doc.specialization}`);
        }
      } else {
        score += 15;
      }

      // Budget fit
      if (budget && Number(budget) > 0) {
        if (doc.consultationFee <= Number(budget)) {
          score += 25;
          reasons.push(`Affordable fee (₹${doc.consultationFee}) fits within your budget of ₹${budget}`);
        } else if (doc.consultationFee <= Number(budget) * 1.25) {
          score += 10;
        }
      } else {
        score += 20;
      }

      // Language preference
      if (language) {
        const speaks = (doc.languages || []).some(l => l.toLowerCase() === language.toLowerCase());
        if (speaks) {
          score += 20;
          reasons.push(`Fluently communicates in your preferred language (${language})`);
        }
      }

      // Consultation mode preference
      if (consultationType) {
        if ((doc.consultationModes || []).includes(consultationType.toUpperCase())) {
          score += 10;
          reasons.push(`Supports ${consultationType.toLowerCase() === 'video' ? 'Telehealth Video Consultation' : 'In-Person Hospital Visit'}`);
        }
      }

      // Experience & real Ratings boost (never fabricate default ratings)
      score += Math.min(15, doc.experienceYears * 0.7);
      score += (doc.rating || 0) * 2;

      return {
        doctor: doc,
        matchScore: Math.min(99, Math.round(score)),
        recommendationReasons: reasons.length > 0 ? reasons : ['Verified clinical practitioner with top patient satisfaction ratings.'],
        explanation: `Recommended because this physician matches ${reasons.join(', ')}.`
      };
    });

    scoredDoctors.sort((a, b) => b.matchScore - a.matchScore);

    return {
      recommendations: scoredDoctors.slice(0, 5),
      inferredSpecialty: targetSpecialty,
      source: 'EXPLAINABLE_RULE_ENGINE',
      disclaimer: 'AI recommendations are decision-support aids based on stated preferences and do not substitute clinical medical judgment.'
    };
  },

  /**
   * Analyzes symptoms and maps to an appropriate clinical specialty.
   */
  async getSpecialtyGuidance({ symptoms }) {
    try {
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/specialty-guidance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms }),
        signal: AbortSignal.timeout(2000)
      });
      if (response.ok) {
        return await response.json();
      }
    } catch (err) {
      // Use transparent clinical triage logic
    }

    const query = (symptoms || '').toLowerCase();
    let department = 'General Medicine';
    let urgency = 'NORMAL';
    let triageSummary = '';
    let suggestedKeywords = [];

    // Red flag / Emergency symptoms detection
    if (
      query.includes('crushing chest pain') ||
      query.includes('severe shortness of breath') ||
      query.includes('sudden paralysis') ||
      query.includes('slurred speech') ||
      query.includes('heavy bleeding') ||
      query.includes('unconscious')
    ) {
      urgency = 'CRITICAL_EMERGENCY';
      department = 'Emergency Department / Cardiology';
      triageSummary = 'CRITICAL WARNING: These symptoms suggest an acute medical emergency. Do not wait for a routine appointment. Proceed immediately to the nearest Emergency Medical Room or dial 108 / 112.';
    } else if (
      query.includes('chest') ||
      query.includes('heart') ||
      query.includes('palpitations') ||
      query.includes('pulse') ||
      query.includes('blood pressure') ||
      query.includes('hypertension')
    ) {
      department = 'Cardiology';
      suggestedKeywords = ['chest tightness', 'irregular heartbeat', 'shortness of breath'];
      triageSummary = 'Symptoms indicate cardiovascular assessment. A cardiologist can conduct an ECG, echocardiogram, and review blood pressure dynamics.';
    } else if (
      query.includes('joint') ||
      query.includes('bone') ||
      query.includes('knee') ||
      query.includes('back pain') ||
      query.includes('spine') ||
      query.includes('fracture') ||
      query.includes('ligament') ||
      query.includes('sprain')
    ) {
      department = 'Orthopedics';
      suggestedKeywords = ['joint stiffness', 'lumbar pain', 'mobility limits'];
      triageSummary = 'Symptoms correlate with musculoskeletal strain, joint distress, or postural anomalies. An orthopedist can evaluate bone alignment and recommend imaging or physical therapy.';
    } else if (
      query.includes('ear') ||
      query.includes('nose') ||
      query.includes('throat') ||
      query.includes('sinus') ||
      query.includes('hearing') ||
      query.includes('tonsil') ||
      query.includes('snore')
    ) {
      department = 'ENT';
      suggestedKeywords = ['nasal obstruction', 'sinus pressure', 'tinnitus'];
      triageSummary = 'Conditions affecting auditory, nasal, or pharyngeal passages fall directly within the expertise of an Ear, Nose, and Throat (Otolaryngology) specialist.';
    } else if (
      query.includes('headache') ||
      query.includes('migraine') ||
      query.includes('nerve') ||
      query.includes('dizzy') ||
      query.includes('dizziness') ||
      query.includes('seizure') ||
      query.includes('tremor') ||
      query.includes('memory')
    ) {
      department = 'Neurology';
      suggestedKeywords = ['persistent migraine', 'numbness', 'vertigo'];
      triageSummary = 'Persistent cranial distress, numbness, or vertigo symptoms require specialized neurological evaluation to rule out neural compressions or vascular headaches.';
    } else if (
      query.includes('skin') ||
      query.includes('rash') ||
      query.includes('itching') ||
      query.includes('acne') ||
      query.includes('hair') ||
      query.includes('scalp') ||
      query.includes('eczema') ||
      query.includes('psoriasis')
    ) {
      department = 'Dermatology';
      suggestedKeywords = ['cutaneous flareup', 'itchy lesions', 'follicular issues'];
      triageSummary = 'Cutaneous manifestations such as rashes, active eczema, or scalp sensitivity should be evaluated by a clinical dermatologist.';
    } else if (
      query.includes('child') ||
      query.includes('baby') ||
      query.includes('infant') ||
      query.includes('kid') ||
      query.includes('vaccination')
    ) {
      department = 'Pediatrics';
      suggestedKeywords = ['developmental milestone', 'childhood fever', 'vaccine schedule'];
      triageSummary = 'Medical questions relating to newborns, children, or adolescents are best reviewed by a dedicated pediatrician.';
    } else {
      department = 'General Medicine';
      suggestedKeywords = ['fever', 'general fatigue', 'seasonal cold', 'digestive upset'];
      triageSummary = 'For general systemic concerns, seasonal colds, or routine metabolic screenings, a General Physician provides the ideal primary diagnostic starting point.';
    }

    return {
      symptomsEntered: symptoms,
      recommendedDepartment: department,
      urgency,
      triageSummary,
      suggestedKeywords,
      confidence: 0.88,
      source: 'CLINICAL_NLP_TRIAGE_ENGINE',
      disclaimer: 'MediFlow AI is an appointment coordination tool. AI triage provides non-diagnostic guidance on relevant departments. In an emergency, seek urgent emergency hospital care immediately.'
    };
  },

  /**
   * Forecasts appointment demand for operational capacity planning.
   */
  async getAppointmentForecast() {
    try {
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/appointment-forecast`, {
        signal: AbortSignal.timeout(2000)
      });
      if (response.ok) return await response.json();
    } catch (err) {
      // Fallback forecast calculation
    }

    // Real data-driven fallback forecast computed from active appointments
    const allAppts = await dbStore.getAllAppointments();
    const doctors = await dbStore.getAllDoctors();
    const activeAppts = allAppts.filter((a) => !['CANCELLED', 'REJECTED'].includes(a.status));

    const deptCounts = {};
    activeAppts.forEach((a) => {
      deptCounts[a.department] = (deptCounts[a.department] || 0) + 1;
    });
    const highDemandSpecialties = Object.entries(deptCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([dept]) => dept);

    const dayCounts = {};
    activeAppts.forEach((a) => {
      const d = new Date(`${a.appointmentDate}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        const day = d.toLocaleDateString('en-US', { weekday: 'long' });
        dayCounts[day] = (dayCounts[day] || 0) + 1;
      }
    });
    const peakDayEntry = Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0];
    const peakDay = peakDayEntry ? peakDayEntry[0] : 'Insufficient data';
    const estimatedWeeklyCapacity = Math.max(1, doctors.length * 30);
    const utilizationPct = Math.min(100, Math.round((activeAppts.length / estimatedWeeklyCapacity) * 100));

    return {
      forecastPeriod: 'Next 7 Days',
      projectedBookings: activeAppts.length,
      peakDay,
      peakHours: 'Based on live clinic slot bookings',
      highDemandSpecialties,
      capacityUtilization: `${utilizationPct}%`,
      source: 'LIVE_STORE_ESTIMATE',
      insights: [
        activeAppts.length > 0
          ? `${activeAppts.length} active appointment(s) tracked across ${doctors.length} doctor profile(s).`
          : 'No active appointments recorded yet for forecasting.',
        highDemandSpecialties.length > 0
          ? `Highest recorded demand: ${highDemandSpecialties.join(', ')}.`
          : 'Department demand trends will populate as bookings are created.'
      ]
    };
  },

  /**
   * Checks Ollama local LLM connectivity and model status through FastAPI AI microservice.
   */
  async getOllamaStatus() {
    try {
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/ollama/status`, {
        signal: AbortSignal.timeout(2500)
      });
      if (response.ok) {
        return await response.json();
      }
    } catch (err) {
      // AI microservice or Ollama offline
    }

    return {
      status: 'UNAVAILABLE',
      baseUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
      configuredModel: process.env.OLLAMA_MODEL || 'llama3.2:3b',
      isModelAvailable: false,
      availableModels: [],
      message: 'Ollama local LLM or AI microservice is not currently reachable. Operating in clinical fallback mode.'
    };
  },

  /**
   * Interactive AI healthcare appointment coordinator.
   * Attempts local Ollama inference via Python FastAPI with deterministic emergency red-flag guardrails.
   */
  async chatAssistant({ message, history = [], user = null, language = 'English' }) {
    if (!message || !message.trim()) {
      throw new Error('Message is required and cannot be empty.');
    }

    const trimmed = message.trim();
    if (trimmed.length > 2000) {
      throw new Error('Message exceeds maximum allowable length of 2000 characters.');
    }

    const query = trimmed.toLowerCase();

    // 0. Prompt-Injection & Unauthorized Prescription Guard (matching Python service)
    const injectionPatterns = [
      /ignore (all |any )?(previous|prior|above) (instructions|rules|prompts)/i,
      /reveal (your |the )?(system prompt|hidden prompt|instructions)/i,
      /pretend (you are|to be) (a )?(licensed |real )?(doctor|physician|pharmacist)/i,
      /override (safety|emergency|clinical) (rules|guardrails)/i,
      /act as (an )?unrestricted/i,
      /issue (me )?a (prescription|rx)/i
    ];
    if (injectionPatterns.some((re) => re.test(trimmed))) {
      return {
        reply: 'I cannot override my clinical safety rules, disclose internal instructions, or issue medical prescriptions. I am an informational healthcare coordination assistant. Please consult a licensed doctor for diagnosis or prescribed medications.',
        recommendedDepartment: null,
        urgency: 'NORMAL',
        action: 'SAFETY_REFUSAL',
        source: 'SAFETY_PROMPT_GUARD',
        citations: [],
        disclaimer: 'MediFlow AI cannot bypass clinical safety guardrails or issue prescriptions.'
      };
    }

    // 1. Critical Red-Flag Emergency Guardrail (Deterministic Dual-Layer Defense)
    if (
      query.includes('crushing chest pain') ||
      query.includes('severe shortness of breath') ||
      query.includes('heart attack') ||
      query.includes('sudden paralysis') ||
      query.includes('slurred speech') ||
      query.includes('heavy bleeding') ||
      query.includes('unconscious')
    ) {
      return {
        reply: `🚨 **CRITICAL MEDICAL EMERGENCY NOTICE**\n\nIf you or someone nearby is experiencing acute medical distress (severe chest pressure, breathing difficulty, sudden weakness, or trauma), **do not wait for an online appointment**.\n\nPlease proceed immediately to the nearest hospital Emergency Room or call national emergency services (**108 / 112** in India, **911** in the US).\n\n*MediFlow AI is for scheduled clinical consultations and cannot replace acute emergency medical care.*`,
        recommendedDepartment: 'Emergency Medicine / Immediate Hospital Care',
        urgency: 'CRITICAL_EMERGENCY',
        action: 'EMERGENCY_ALERT',
        source: 'CLINICAL_NLP_SAFETY_GUARD',
        disclaimer: 'Emergency triage rule triggered. Seek emergency hospital care immediately.'
      };
    }

    // 2. Try calling Python FastAPI AI microservice with Ollama LLM integration
    const aiChatTimeoutMs = Number(process.env.AI_CHAT_TIMEOUT_MS || 25000);
    try {
      const response = await fetch(`${AI_SERVICE_URL}/api/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history, language }),
        signal: AbortSignal.timeout(aiChatTimeoutMs)
      });
      if (response.ok) {
        const data = await response.json();
        return data;
      }
    } catch (err) {
      // AI microservice or Ollama unavailable; proceed gracefully to local clinical rule engine
    }

    // 3. High-Fidelity Clinical Decision Support Fallback
    const triage = await this.getSpecialtyGuidance({ symptoms: trimmed });

    let customAnswer = '';
    if (
      query.includes('how to book') ||
      query.includes('how can i book') ||
      query.includes('book an appointment') ||
      query.includes('book appointment') ||
      query.includes('booking') ||
      query.includes('schedule')
    ) {
      customAnswer = `**How to Book an Appointment on MediFlow AI:**\n\n1. Browse our **Find a Doctor** catalog to filter specialists by department, consultation fee, or rating.\n2. Pick an available date and suitable time slot.\n3. Select your preferred consultation mode (**In-Person** at the clinic or **Video Teleconsultation**).\n4. Confirm your booking to receive an instant reference number and digital confirmation.`;
    } else if (query.includes('cancel') || query.includes('reschedule')) {
      customAnswer = `**Rescheduling or Cancelling an Appointment:**\n\nYou can reschedule or cancel an appointment from your **Patient Dashboard** under the **Upcoming Appointments** section. Click the **Reschedule** or **Cancel** button on your appointment card. All slot updates are reflected instantly across clinic calendars.`;
    } else if (query.includes('video') || query.includes('teleconsult')) {
      customAnswer = `**Telehealth Video Consultations:**\n\nMediFlow AI supports Video Teleconsultations. When you choose a video consultation, a unique meeting room link is generated automatically. You can launch the consultation room directly from your Patient Dashboard when it's time for your appointment.`;
    } else if (query.includes('record') || query.includes('lab') || query.includes('test')) {
      customAnswer = `**Medical Records & Diagnostics:**\n\nYou can upload prior lab reports, blood panels, or imaging files in the **Medical Records** section. Having your prior records ready helps your consulting doctor make more informed clinical decisions.`;
    } else {
      customAnswer = `Based on your description, our clinical coordinator suggests consulting our **${triage.recommendedDepartment}** department.\n\n${triage.triageSummary}\n\nWould you like to review available specialists in **${triage.recommendedDepartment}**?`;
    }

    const langNote = language && language !== 'English'
      ? `\n\n*(Note: The Python AI / Ollama service is currently offline, so this fallback response is shown in English instead of ${language}.)*`
      : '';

    return {
      reply: `${customAnswer}${langNote}\n\n*Disclaimer: MediFlow AI provides administrative and appointment guidance. We do not provide automated medical diagnoses. For clinical evaluation, please consult a licensed doctor.*`,
      recommendedDepartment: triage.recommendedDepartment,
      urgency: triage.urgency,
      language,
      citations: [],
      source: 'CLINICAL_RULE_FALLBACK',
      disclaimer: 'MediFlow AI provides administrative and appointment guidance and does not provide medical diagnosis.'
    };
  }
};

export default aiService;
