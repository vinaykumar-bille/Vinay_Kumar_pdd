import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { ShieldAlert, Database, Trash2, FileText } from 'lucide-react';

export const MedicalDisclaimer = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F9]">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#087F8C]">Clinical &amp; Data Governance</p>
          <h1 className="text-3xl font-bold text-[#15324F]">Medical Disclaimer, Data Retention &amp; Account Deletion</h1>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 font-medium">
            Draft notice requiring formal legal and clinical compliance review prior to public production launch.
          </p>
        </div>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#15324F]">
            <ShieldAlert className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-lg font-bold">1. Non-Diagnostic Medical Disclaimer</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            MediFlow AI is a healthcare appointment scheduling and coordination platform. All AI-generated symptom
            guidance, specialty recommendations, and educational summaries are strictly informational aids. They do{' '}
            <strong>not</strong> constitute a medical diagnosis, treatment plan, or prescription, and do not establish a
            doctor–patient relationship. Always consult a licensed physician for clinical evaluation.
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            For acute or life-threatening emergencies (such as severe chest pain, breathing distress, slurred speech,
            sudden paralysis, or heavy bleeding), call <strong>108 / 112</strong> (India) or <strong>911</strong> (US)
            immediately.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#15324F]">
            <Database className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-lg font-bold">2. Data Retention Policy</h2>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600">
            <li>Account credentials are stored as bcrypt password hashes; plaintext passwords are never saved or logged.</li>
            <li>Email verification and password reset tokens are stored strictly as SHA-256 hashes with expiration limits.</li>
            <li>Medical record metadata and clinical audit logs are retained in accordance with clinic operational policies and applicable healthcare regulations.</li>
            <li>Development/demo environments use synthetic data only and are clearly separated from production MongoDB Atlas storage.</li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#15324F]">
            <Trash2 className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-lg font-bold">3. Account Deletion Information</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Users may request permanent deletion of their account at any time after verifying their current password.
            When an account is deleted via the authenticated <code>DELETE /api/auth/account</code> endpoint:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600">
            <li>The user account, patient profile, uploaded discretionary medical records, and notifications are removed.</li>
            <li>Future upcoming appointments are automatically cancelled so clinic time slots are freed.</li>
            <li>A minimal anonymized audit log entry (<code>ACCOUNT_DELETED</code>) is retained for security traceability.</li>
          </ul>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <FileText className="w-4 h-4 text-[#087F8C]" />
            <span>Related documents:</span>
          </div>
          <div className="flex flex-wrap gap-4 text-sm font-semibold">
            <Link to="/privacy-policy" className="text-[#087F8C] hover:underline">Privacy Policy</Link>
            <Link to="/terms-and-conditions" className="text-[#087F8C] hover:underline">Terms and Conditions</Link>
            <Link to="/contact" className="text-[#087F8C] hover:underline">Contact Us</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default MedicalDisclaimer;
