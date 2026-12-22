import React from 'react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import {
  Calendar,
  PlusCircle,
  FileText,
  FolderHeart,
  MessageSquareHeart,
  User,
  Users,
  LineChart,
  UserSquare2,
  ListTodo,
  LogOut,
  Stethoscope,
  Clock,
  Sparkles,
  ShieldCheck,
  Building,
  ClipboardList
} from 'lucide-react';

export const Sidebar = ({ activeTab, setActiveTab }) => {
  const { user, logout } = useAuth();
  const role = (user?.role || '').toUpperCase();

  const patientTabs = [
    { id: 'overview', name: 'Overview', icon: Calendar },
    { id: 'book', name: 'Book Appointment', icon: PlusCircle },
    { id: 'history', name: 'Prescriptions & History', icon: FileText },
    { id: 'records', name: 'Medical Records', icon: FolderHeart },
    { id: 'ai-chat', name: 'AI Health Assistant', icon: MessageSquareHeart },
    { id: 'profile', name: 'My Profile', icon: User }
  ];

  const doctorTabs = [
    { id: 'appointments', name: 'Appointments Queue', icon: ListTodo },
    { id: 'schedule', name: 'Availability & Schedule', icon: Clock },
    { id: 'prescriptions', name: 'Issued Prescriptions', icon: FileText },
    { id: 'patients', name: 'My Patients & History', icon: Users },
    { id: 'profile', name: 'Professional Profile', icon: UserSquare2 }
  ];

  const adminTabs = [
    { id: 'analytics', name: 'Analytics & Reports', icon: LineChart },
    { id: 'doctors', name: 'Doctor Registry', icon: Stethoscope },
    { id: 'specializations', name: 'Specialties Manager', icon: Sparkles },
    { id: 'patients', name: 'Patient Directory', icon: Users },
    { id: 'appointments', name: 'All Appointments', icon: Calendar },
    { id: 'audit', name: 'System Audit Logs', icon: ClipboardList }
  ];

  const getTabs = () => {
    if (role === 'PATIENT') return patientTabs;
    if (role === 'DOCTOR') return doctorTabs;
    if (role === 'ADMIN') return adminTabs;
    return [];
  };

  const getRoleHeader = () => {
    if (role === 'PATIENT') return { title: "Patient Portal", subtitle: user?.email, color: "bg-[#15324F]" };
    if (role === 'DOCTOR') return { title: "Doctor Clinical Portal", subtitle: "Practitioner Access", color: "bg-[#087F8C]" };
    if (role === 'ADMIN') return { title: "Platform Administration", subtitle: "System Admin", color: "bg-[#15324F]" };
    return { title: "MediFlow AI", subtitle: "", color: "bg-[#15324F]" };
  };

  const tabs = getTabs();
  const header = getRoleHeader();

  return (
    <aside className="w-full md:w-64 bg-white border-r border-slate-200/80 flex flex-col min-h-screen shadow-xs">
      {/* Sidebar Header Account Visualizer */}
      <div className={`p-6 ${header.color} text-white`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-white/15 flex items-center justify-center border border-white/20 font-bold text-lg">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <h3 className="font-bold text-sm truncate">{user?.name}</h3>
              <p className="text-[11px] text-white/80 font-medium truncate">{header.title}</p>
            </div>
          </div>
          <NotificationBell onDark alignLeft />
        </div>
      </div>

      {/* Tabs Menu Navigation */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg font-semibold text-xs transition ${
                isSelected
                  ? 'bg-[#087F8C]/10 text-[#15324F] border-l-4 border-[#087F8C] pl-3 font-bold'
                  : 'text-slate-600 hover:text-[#15324F] hover:bg-slate-50'
              }`}
            >
              <Icon className={`w-4 h-4 ${isSelected ? 'text-[#087F8C]' : 'text-slate-400'}`} />
              <span className="truncate">{tab.name}</span>
            </button>
          );
        })}
      </nav>

      {/* Logout Footer anchor */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs text-red-600 hover:bg-red-50 hover:text-red-700 transition"
        >
          <LogOut className="w-4 h-4 text-red-500" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
