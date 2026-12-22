import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const NotFound = () => {
  return (
    <main className="min-h-screen bg-[#F5F7F9] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 mx-auto rounded-lg bg-[#15324F]/10 text-[#15324F] flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-[#087F8C]" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#087F8C]">Error 404</p>
        <h1 className="text-2xl font-bold text-[#15324F]">Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The page you requested does not exist or may have been moved. Return to MediFlow AI to continue.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#087F8C] hover:bg-[#066a75] text-white text-sm font-semibold rounded-lg transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-5 py-2.5 border border-slate-300 text-[#15324F] hover:bg-slate-50 text-sm font-semibold rounded-lg transition"
          >
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
