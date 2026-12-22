import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Modal,
  BackHandler,
  Linking,
  Alert
} from 'react-native';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import mobileApi from './src/services/api';
import { Header } from './src/components/Header';
import { HomeScreen } from './src/screens/HomeScreen';
import { DoctorSearchScreen } from './src/screens/DoctorSearchScreen';
import { BookingScreen } from './src/screens/BookingScreen';
import { AppointmentsListScreen } from './src/screens/AppointmentsListScreen';
import { PrescriptionsScreen } from './src/screens/PrescriptionsScreen';
import { AIAssistantScreen } from './src/screens/AIAssistantScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { Doctor, Appointment, Notification } from './src/types';
import { NotificationsModal } from './src/screens/NotificationsModal';

type Tab = 'home' | 'doctors' | 'appointments' | 'prescriptions' | 'ai' | 'profile';

const NAV_ITEMS: Array<{ id: Tab; label: string; code: string }> = [
  { id: 'home', label: 'Home', code: 'HM' },
  { id: 'doctors', label: 'Doctors', code: 'DR' },
  { id: 'appointments', label: 'Bookings', code: 'AP' },
  { id: 'prescriptions', label: 'Meds', code: 'RX' },
  { id: 'ai', label: 'AI Triage', code: 'AI' },
  { id: 'profile', label: 'Profile', code: 'ME' },
];

const NavGlyph: React.FC<{ code: string; active: boolean }> = ({ code, active }) => {
  const color = active ? '#087F8C' : '#64748B';
  return (
    <View style={[styles.glyphBox, active && styles.glyphBoxActive]}>
      <Text style={[styles.glyphText, { color }]}>{code}</Text>
    </View>
  );
};

const MainNavigator: React.FC = () => {
  const { user } = useAuth();
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [activeVideoAppt, setActiveVideoAppt] = useState<Appointment | null>(null);
  const [searchInitialDept, setSearchInitialDept] = useState<string>('All');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState('');

  const dedupeNotifications = (items: Notification[]) => {
    const seen = new Set<string>();
    return items.filter((n) => {
      if (!n?.id || seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });
  };

  const fetchNotifications = async (targetUserId?: string) => {
    const uid = targetUserId || user?.id;
    if (!uid) {
      setNotifications([]);
      setNotifError('');
      return;
    }
    setNotifLoading(true);
    setNotifError('');
    try {
      const items = await mobileApi.notifications.getAll(uid);
      setNotifications(Array.isArray(items) ? dedupeNotifications(items) : []);
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setNotifLoading(false);
    }
  };

  // Clear stale notification state immediately on logout or account switch and sync from backend
  useEffect(() => {
    setNotifications([]);
    setNotifError('');
    setNotifModalVisible(false);
    if (!user?.id) return;
    fetchNotifications(user.id);
  }, [user?.id]);

  // Keep unread badge synced when navigating tabs or opening modal
  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications(user.id);
  }, [activeTab, notifModalVisible]);

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await mobileApi.notifications.markOneAsRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Failed to mark notification as read.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!user?.id) return;
    try {
      await mobileApi.notifications.markAsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Failed to mark notifications as read.');
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await mobileApi.notifications.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Failed to delete notification.');
    }
  };

  // Android hardware back-button handling
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (notifModalVisible) {
        setNotifModalVisible(false);
        return true;
      }
      if (activeVideoAppt) {
        setActiveVideoAppt(null);
        return true;
      }
      if (bookingDoctor) {
        setBookingDoctor(null);
        return true;
      }
      if (!user && authView === 'register') {
        setAuthView('login');
        return true;
      }
      if (user && activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [activeVideoAppt, bookingDoctor, user, authView, activeTab]);

  const handleOpenVideoMeeting = async () => {
    const url = activeVideoAppt?.videoMeetingUrl || '';
    if (!url || !/^https?:\/\//i.test(url)) {
      Alert.alert('Meeting Link Unavailable', 'No external video consultation link is attached to this appointment yet.');
      return;
    }
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Cannot Open Link', 'No compatible browser or video app was found on this device.');
      }
    } catch {
      Alert.alert('Connection Error', 'Unable to launch the external video consultation link.');
    }
  };

  if (!user) {
    if (authView === 'register') {
      return (
        <RegisterScreen
          onSuccess={() => setActiveTab('home')}
          onNavigateLogin={() => setAuthView('login')}
        />
      );
    }
    return (
      <LoginScreen
        onSuccess={() => setActiveTab('home')}
        onNavigateRegister={() => setAuthView('register')}
      />
    );
  }

  const handleNavigateSearchWithDept = (dept?: string) => {
    setSearchInitialDept(dept || 'All');
    setActiveTab('doctors');
  };

  const handleSelectDoctorForBooking = (doc: Doctor) => {
    setBookingDoctor(doc);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Header
        title="MediFlow AI"
        subtitle="Smart Healthcare & Appointments"
        unreadCount={unreadNotifications}
        onNotificationPress={() => {
          setNotifModalVisible(true);
          fetchNotifications(user?.id);
        }}
      />

      <View style={styles.screenArea}>
        {bookingDoctor ? (
          <BookingScreen
            doctor={bookingDoctor}
            onSuccess={() => {
              setBookingDoctor(null);
              setActiveTab('appointments');
            }}
            onCancel={() => setBookingDoctor(null)}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeScreen
                onNavigateSearch={handleNavigateSearchWithDept}
                onNavigateBooking={handleSelectDoctorForBooking}
                onNavigateAppointments={() => setActiveTab('appointments')}
                onNavigatePrescriptions={() => setActiveTab('prescriptions')}
                onNavigateAI={() => setActiveTab('ai')}
              />
            )}
            {activeTab === 'doctors' && (
              <DoctorSearchScreen
                initialDepartment={searchInitialDept}
                onSelectDoctor={handleSelectDoctorForBooking}
              />
            )}
            {activeTab === 'appointments' && (
              <AppointmentsListScreen
                onJoinVideo={(appt) => setActiveVideoAppt(appt)}
              />
            )}
            {activeTab === 'prescriptions' && <PrescriptionsScreen />}
            {activeTab === 'ai' && (
              <AIAssistantScreen
                onSelectDepartment={(dept) => {
                  setSearchInitialDept(dept);
                  setActiveTab('doctors');
                }}
              />
            )}
            {activeTab === 'profile' && (
              <ProfileScreen onLogout={() => setAuthView('login')} />
            )}
          </>
        )}
      </View>

      {/* Authenticated User Notifications Panel */}
      <NotificationsModal
        visible={notifModalVisible}
        notifications={notifications}
        loading={notifLoading}
        error={notifError}
        onClose={() => setNotifModalVisible(false)}
        onRefresh={() => fetchNotifications(user?.id)}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onDelete={handleDeleteNotification}
      />

      {/* Telehealth Consultation Console Modal */}
      <Modal
        visible={!!activeVideoAppt}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveVideoAppt(null)}
      >
        <View style={styles.videoModalBackdrop}>
          <View style={styles.videoModalCard}>
            <View style={styles.videoTopHeader}>
              <View style={styles.videoHeaderTextWrap}>
                <Text style={styles.videoLiveBadge}>AUTHORIZED TELEHEALTH SESSION</Text>
                <Text style={styles.videoTitle}>{activeVideoAppt?.doctorName}</Text>
                <Text style={styles.videoSub}>
                  {activeVideoAppt?.department} • Ref: {activeVideoAppt?.appointmentNumber}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setActiveVideoAppt(null)}
                accessibilityRole="button"
                accessibilityLabel="Close video consultation dialog"
              >
                <Text style={styles.videoClose}>Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.videoPreviewArea}>
              <Text style={styles.videoFrameText}>External Video Consultation Room</Text>
              <Text style={styles.videoFrameSub}>
                {activeVideoAppt?.videoMeetingUrl
                  ? 'Tap below to launch your scheduled meeting link in your browser.'
                  : 'No external video link has been assigned to this booking yet.'}
              </Text>
            </View>

            <View style={styles.videoActions}>
              {activeVideoAppt?.videoMeetingUrl ? (
                <TouchableOpacity
                  style={styles.launchVideoBtn}
                  onPress={handleOpenVideoMeeting}
                >
                  <Text style={styles.launchVideoBtnText}>Launch Video Meeting</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={styles.endCallBtn}
                onPress={() => setActiveVideoAppt(null)}
              >
                <Text style={styles.endCallBtnText}>Return to Bookings</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        {NAV_ITEMS.map((tab) => {
          const isActive = activeTab === tab.id && !bookingDoctor;
          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.navItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
              onPress={() => {
                setBookingDoctor(null);
                setActiveTab(tab.id);
              }}
            >
              <NavGlyph code={tab.code} active={isActive} />
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#15324F',
  },
  screenArea: {
    flex: 1,
    backgroundColor: '#F5F7F9',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingVertical: 8,
    paddingBottom: 14,
    paddingHorizontal: 4,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  glyphBox: {
    minWidth: 28,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  glyphBoxActive: {
    borderColor: '#087F8C',
    backgroundColor: 'rgba(8, 127, 140, 0.12)',
  },
  glyphText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  navLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
  },
  navLabelActive: {
    color: '#15324F',
    fontWeight: '800',
  },
  videoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    justifyContent: 'center',
    padding: 16,
  },
  videoModalCard: {
    backgroundColor: '#15324F',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  videoTopHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  videoHeaderTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  videoLiveBadge: {
    color: '#5EEAD4',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  videoTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 4,
  },
  videoSub: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    marginTop: 2,
  },
  videoClose: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  videoPreviewArea: {
    paddingVertical: 28,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  videoFrameText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  videoFrameSub: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 18,
  },
  videoActions: {
    gap: 10,
    marginTop: 18,
  },
  launchVideoBtn: {
    backgroundColor: '#087F8C',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  launchVideoBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  endCallBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  endCallBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
