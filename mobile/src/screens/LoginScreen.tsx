import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Role } from '../types';

interface LoginScreenProps {
  onSuccess: () => void;
  onNavigateRegister: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onSuccess, onNavigateRegister }) => {
  const { login, demoLogin, loading, isDemoModeEnabled } = useAuth();
  const [selectedRole, setSelectedRole] = useState<'patient' | 'doctor' | 'receptionist' | 'admin'>('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleRoleSelect = (role: 'patient' | 'doctor' | 'receptionist' | 'admin') => {
    setSelectedRole(role);
    setError('');
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please provide both email address and password.');
      return;
    }
    setError('');
    try {
      await login(email.trim(), selectedRole, password);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Login failed. Please verify your credentials.');
    }
  };

  const handleQuickDemo = async (role: Role) => {
    setError('');
    try {
      await demoLogin(role);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Demo login is unavailable.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <View style={styles.headerArea}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>MF</Text>
          </View>
          <Text style={styles.brandTitle}>MediFlow AI</Text>
          <Text style={styles.tagline}>Sign in to manage appointments and healthcare records.</Text>
        </View>

        <View style={styles.roleTabs}>
          {(['patient', 'doctor', 'receptionist', 'admin'] as const).map(role => (
            <TouchableOpacity
              key={role}
              onPress={() => handleRoleSelect(role)}
              style={[
                styles.roleTab,
                selectedRole === role && styles.roleTabActive
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Select ${role} role`}
            >
              <Text style={[
                styles.roleTabText,
                selectedRole === role && styles.roleTabTextActive
              ]}>
                {role === 'receptionist' ? 'Staff' : role.charAt(0).toUpperCase() + role.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {isDemoModeEnabled ? (
          <View style={styles.quickLoginBox}>
            <Text style={styles.quickLoginLabel}>Development Demo Accounts (EXPO_PUBLIC_DEMO_MODE=true)</Text>
            <View style={styles.quickButtonsRow}>
              <TouchableOpacity onPress={() => handleQuickDemo('PATIENT')} style={styles.demoBtn}>
                <Text style={styles.demoBtnText}>Patient</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleQuickDemo('DOCTOR')} style={styles.demoBtn}>
                <Text style={styles.demoBtnText}>Doctor</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleQuickDemo('RECEPTIONIST')} style={styles.demoBtn}>
                <Text style={styles.demoBtnText}>Staff</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleQuickDemo('ADMIN')} style={styles.demoBtn}>
                <Text style={styles.demoBtnText}>Admin</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@example.com"
            placeholderTextColor="#94a3b8"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Account Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="Enter your password"
            placeholderTextColor="#94a3b8"
          />
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
          onPress={handleLogin}
          disabled={loading}
          accessibilityRole="button"
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Sign In as {selectedRole.toUpperCase()}</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>New to MediFlow AI? </Text>
          <TouchableOpacity onPress={onNavigateRegister}>
            <Text style={styles.footerLink}>Register</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F5F7F9',
    justifyContent: 'center',
    padding: 20,
    paddingTop: 48,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  headerArea: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandBadge: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#15324F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  brandBadgeText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#15324F',
  },
  tagline: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  roleTabs: {
    flexDirection: 'row',
    backgroundColor: '#F5F7F9',
    borderRadius: 8,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  roleTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  roleTabActive: {
    backgroundColor: '#15324F',
  },
  roleTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  roleTabTextActive: {
    color: '#FFFFFF',
  },
  quickLoginBox: {
    backgroundColor: '#f0f9fa',
    borderWidth: 1,
    borderColor: '#99d6dc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 16,
  },
  quickLoginLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15324F',
    marginBottom: 8,
  },
  quickButtonsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  demoBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#087F8C',
  },
  demoBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#087F8C',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
    color: '#b91c1c',
    fontWeight: '600',
  },
  formGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#202B36',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#202B36',
    backgroundColor: '#FFFFFF',
  },
  submitBtn: {
    backgroundColor: '#087F8C',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  footerText: {
    fontSize: 12,
    color: '#64748b',
  },
  footerLink: {
    fontSize: 12,
    color: '#087F8C',
    fontWeight: '700',
  },
});

export default LoginScreen;
