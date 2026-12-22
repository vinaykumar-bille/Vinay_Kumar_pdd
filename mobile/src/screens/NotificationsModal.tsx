import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { Notification } from '../types';

interface NotificationsModalProps {
  visible: boolean;
  notifications: Notification[];
  loading: boolean;
  error: string;
  onClose: () => void;
  onRefresh: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete: (id: string) => void;
}

const formatTimestamp = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  visible,
  notifications,
  loading,
  error,
  onClose,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onDelete
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {unreadCount > 0 ? (
              <TouchableOpacity
                style={styles.markAllBtn}
                onPress={onMarkAllRead}
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
              >
                <Text style={styles.markAllText}>Mark All Read</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
            >
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={onRefresh} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor="#087F8C" />
          }
        >
          {loading && notifications.length === 0 ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="small" color="#087F8C" />
              <Text style={styles.emptySub}>Loading notifications...</Text>
            </View>
          ) : !error && notifications.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptySub}>
                Appointment confirmations, reminders, and prescription updates will appear here.
              </Text>
            </View>
          ) : (
            notifications.map((item) => (
              <View
                key={item.id}
                style={[styles.card, !item.read && styles.cardUnread]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.titleWrap}>
                    {!item.read ? <View style={styles.unreadDot} /> : null}
                    <Text style={styles.cardTitle}>{item.title}</Text>
                  </View>
                  <Text style={styles.timestamp}>{formatTimestamp(item.createdAt)}</Text>
                </View>

                <Text style={styles.cardMessage}>{item.message}</Text>

                <View style={styles.cardActions}>
                  {!item.read ? (
                    <TouchableOpacity
                      style={styles.actionReadBtn}
                      onPress={() => onMarkRead(item.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Mark ${item.title} as read`}
                    >
                      <Text style={styles.actionReadText}>Mark as Read</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.readLabel}>Read</Text>
                  )}
                  <TouchableOpacity
                    style={styles.actionDeleteBtn}
                    onPress={() => onDelete(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${item.title}`}
                  >
                    <Text style={styles.actionDeleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7F9',
    paddingTop: 44,
  },
  header: {
    backgroundColor: '#15324F',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  markAllBtn: {
    backgroundColor: '#087F8C',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  markAllText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  errorBox: {
    margin: 14,
    marginBottom: 0,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: '#B91C1C',
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  retryText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
  },
  list: {
    flex: 1,
  },
  listContent: {
    padding: 14,
    paddingBottom: 32,
  },
  centerBox: {
    paddingVertical: 64,
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15324F',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  cardUnread: {
    borderColor: '#087F8C',
    borderLeftWidth: 4,
    backgroundColor: '#F0F9FA',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#087F8C',
  },
  cardTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#15324F',
  },
  timestamp: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  cardMessage: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
    marginBottom: 10,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
  },
  actionReadBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#087F8C',
  },
  actionReadText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  readLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  actionDeleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  actionDeleteText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
  },
});

export default NotificationsModal;
