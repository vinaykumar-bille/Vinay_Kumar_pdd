import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { Mail, MapPin, ShieldAlert, Clock } from 'lucide-react';

export const ContactUs = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F9]">
      <Navbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#087F8C]">Support &amp; Inquiries</p>
          <h1 className="text-3xl font-bold text-[#15324F]">Contact MediFlow AI</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            For account assistance, clinic onboarding, doctor verification inquiries, or data-deletion requests, contact
            our platform team using the details below.
          </p>
        </div>

        <div className="p-5 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-red-800 space-y-1">
            <p className="font-bold">Medical Emergencies</p>
            <p>
              Do not use email or appointment scheduling for urgent medical conditions. Dial{' '}
              <strong>108 / 112</strong> (India) or <strong>911</strong> (US), or visit the nearest hospital Emergency Room immediately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
            <Mail className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-sm font-bold text-[#15324F]">Email Support</h2>
            <p className="text-sm text-slate-600">support@mediflow.ai</p>
            <p className="text-xs text-slate-500">Placeholder contact — confirm production inbox prior to public launch.</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
            <MapPin className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-sm font-bold text-[#15324F]">Clinic Address</h2>
            <p className="text-sm text-slate-600">Saveetha Campus, Chennai, Tamil Nadu, India</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
            <Clock className="w-5 h-5 text-[#087F8C]" />
            <h2 className="text-sm font-bold text-[#15324F]">Support Hours</h2>
            <p className="text-sm text-slate-600">Monday – Saturday, 09:00 AM – 06:00 PM IST</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-600 space-y-2">
          <h2 className="text-base font-bold text-[#15324F]">Account Deletion &amp; Data Requests</h2>
          <p>
            Authenticated users can permanently delete their account and associated discretionary medical records via the{' '}
            <code>DELETE /api/auth/account</code> workflow (with password confirmation), or by emailing support. See our{' '}
            <Link to="/medical-disclaimer" className="text-[#087F8C] font-semibold underline">
              Medical Disclaimer &amp; Data Retention Policy
            </Link>{' '}
            for details.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ContactUs;
