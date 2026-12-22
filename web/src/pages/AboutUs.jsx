import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { ShieldCheck, Calendar, Video, Stethoscope } from 'lucide-react';

export const AboutUs = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F9]">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-[#087F8C]">About MediFlow AI</p>
          <h1 className="text-3xl font-bold text-[#15324F]">Smart Doctor Appointment &amp; Healthcare Coordination</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            MediFlow AI is a unified web and mobile healthcare coordination platform designed for patients, doctors,
            front-desk receptionists, and clinic administrators. It brings real-time appointment scheduling, role-based
            clinical workflows, digital prescriptions, medical record management, and informational AI-assisted specialty
            triage into one secure workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            {
              icon: Calendar,
              title: 'Real-Time Scheduling',
              text: 'Dynamic doctor working-day calendars, leave checks, and double-booking protection keep clinic queues accurate across web and Android.'
            },
            {
              icon: ShieldCheck,
              title: 'Role-Based Security',
              text: 'Strict isolation across Patient, Doctor, Receptionist, and Admin portals with JWT authentication and server-side audit logging.'
            },
            {
              icon: Video,
              title: 'Telehealth Coordination',
              text: 'Unique meeting links generated per video appointment with authenticated consultation access for assigned doctors and patients.'
            },
            {
              icon: Stethoscope,
              title: 'Safety-First AI Guidance',
              text: 'Non-diagnostic symptom-to-specialty triage with emergency red-flag overrides (108 / 112) and cited public-health educational passages.'
            }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
                <div className="w-10 h-10 rounded-lg bg-[#15324F]/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#087F8C]" />
                </div>
                <h2 className="text-base font-bold text-[#15324F]">{item.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#15324F]">Need help or want to review our policies?</h2>
            <p className="text-sm text-slate-600">Explore our legal disclosures or reach out to our support team.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/contact"
              className="px-4 py-2 bg-[#087F8C] hover:bg-[#066a75] text-white text-sm font-semibold rounded-lg transition"
            >
              Contact Us
            </Link>
            <Link
              to="/medical-disclaimer"
              className="px-4 py-2 border border-slate-300 text-[#15324F] hover:bg-slate-50 text-sm font-semibold rounded-lg transition"
            >
              Medical Disclaimer
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AboutUs;
