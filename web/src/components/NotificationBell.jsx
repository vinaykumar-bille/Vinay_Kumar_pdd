import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check, CheckCheck, Trash2, RefreshCw, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const dedupeById = (items) => {
  const seen = new Set();
  return items.filter((n) => {
    if (!n?.id || seen.has(n.id)) return false;
    seen.add(n.id);
    return true;
  });
};

export const NotificationBell = ({ onDark = false, alignLeft = false }) => {
  const { user, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const wrapperRef = useRef(null);

  const loadNotifications = async (targetUserId) => {
    const uid = targetUserId || user?.id;
    if (!uid) {
      setNotifications([]);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.notifications.getAll(uid);
      setNotifications(Array.isArray(data) ? dedupeById(data) : []);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  // Clear stale notifications immediately when user logs out or switches accounts
  useEffect(() => {
    setNotifications([]);
    setError('');
    setOpen(false);
    if (!isAuthenticated || !user?.id) return;
    loadNotifications(user.id);
  }, [user?.id, isAuthenticated]);

  // Close dropdown on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!isAuthenticated || !user?.id) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (id) => {
    try {
      await api.notifications.markOneAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to mark as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to mark all as read.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.notifications.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Failed to delete notification.');
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications(user.id);
        }}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        className={`relative p-2 rounded-lg transition ${
          onDark
            ? 'text-white/90 hover:text-white hover:bg-white/15'
            : 'text-slate-600 hover:text-[#15324F] hover:bg-slate-100'
        }`}
      >
        <Bell className="w-5 h-5" />
        {!error && unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className={`absolute ${alignLeft ? 'left-0' : 'right-0'} mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden text-[#202B36]`}>
          <div className="px-4 py-3 bg-[#15324F] text-white flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">Notifications</h3>
              <p className="text-[11px] text-white/75">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="px-2 py-1 rounded bg-[#087F8C] hover:bg-[#066a75] text-[11px] font-semibold flex items-center gap-1 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark All
                </button>
              )}
              <button
                type="button"
                onClick={() => loadNotifications(user.id)}
                title="Refresh notifications"
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border-b border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading notifications...</div>
            ) : !error && notifications.length === 0 ? (
              <div className="p-8 text-center space-y-1">
                <p className="text-sm font-bold text-[#15324F]">No notifications</p>
                <p className="text-xs text-slate-500">You have no alerts right now.</p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 space-y-1.5 ${!n.read ? 'bg-[#F0F9FA] border-l-4 border-[#087F8C]' : 'bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#15324F]">{n.title}</p>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">
                      {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <div className="flex items-center justify-between pt-1">
                    {!n.read ? (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087F8C] hover:underline"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark as Read
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Read</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
