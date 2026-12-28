import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { mongoApi } from '../services/api';
import { Colors, Radius, Spacing } from '../theme/colors';
import { UserRole } from '../types/catalog';

const ROLES: { id: UserRole; label: string }[] = [
  { id: 'retail', label: 'Retail Buyer' },
  { id: 'contractor', label: 'Contractor' },
  { id: 'sales', label: 'Sales Rep' },
  { id: 'admin', label: 'Admin' },
];

export function LoginScreen() {
  const { loginUser } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('retail');
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [isOfflineOtp, setIsOfflineOtp] = useState(false);
  const [loading, setLoading] = useState(false);

  const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);

  const handleSendOtp = async () => {
    if (name.trim().length < 2) {
      Alert.alert('Name Required', 'Please enter your full name.');
      return;
    }
    if (cleanPhone.length !== 10) {
      Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await mongoApi.requestOtp(name.trim(), cleanPhone, selectedRole);
      setDemoOtp(res.demoOtp);
      setIsOfflineOtp(false);
      setStep('otp');
    } catch {
      // Offline / local fallback if backend server isn't started yet
      const fallbackOtp = String(Math.floor(100000 + Math.random() * 900000));
      setDemoOtp(fallbackOtp);
      setIsOfflineOtp(true);
      setStep('otp');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length !== 6) {
      Alert.alert('Invalid OTP', 'Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    try {
      if (!isOfflineOtp) {
        const res = await mongoApi.verifyOtp(cleanPhone, otp.trim());
        loginUser(res.user);
      } else {
        if (otp.trim() !== demoOtp) {
          Alert.alert('Invalid OTP', 'OTP does not match. Please try again.');
          return;
        }
        loginUser({
          id: `USR-${Date.now().toString().slice(-6)}`,
          name: name.trim(),
          phone: cleanPhone,
          role: selectedRole,
          isVerified: true,
        });
      }
    } catch (err) {
      Alert.alert('Verification Failed', (err as Error).message || 'Could not verify OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Brand Banner */}
        <View style={styles.brandBox}>
          <View style={styles.logoCircle}>
            <Ionicons name="construct" size={32} color={Colors.textOnDark} />
          </View>
          <Text style={styles.brandTitle}>SRT BUILDMART</Text>
          <Text style={styles.brandSub}>
            Cement • TMT Steel • Power Tools • MS/GI Pipes
          </Text>
        </View>

        {/* Auth Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {step === 'form' ? 'Login / Register' : 'Verify Mobile OTP'}
          </Text>
          <Text style={styles.cardSub}>
            {step === 'form'
              ? 'Enter your name and mobile number to receive a 6-digit OTP.'
              : `Enter the 6-digit OTP sent to +91 ${cleanPhone}`}
          </Text>

          {step === 'form' ? (
            <>
              <Text style={styles.label}>FULL NAME</Text>
              <View style={styles.inputRow}>
                <Ionicons name="person-outline" size={18} color={Colors.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Saravanan Kumar"
                  placeholderTextColor={Colors.textMuted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <Text style={styles.label}>MOBILE NUMBER</Text>
              <View style={styles.inputRow}>
                <Text style={styles.prefix}>+91</Text>
                <TextInput
                  style={styles.input}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>

              <Text style={styles.label}>ACCOUNT TYPE</Text>
              <View style={styles.roleGrid}>
                {ROLES.map((r) => {
                  const active = selectedRole === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.roleChip, active && styles.roleChipActive]}
                      onPress={() => setSelectedRole(r.id)}
                    >
                      <Text style={[styles.roleText, active && styles.roleTextActive]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleSendOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.textOnDark} />
                ) : (
                  <Text style={styles.primaryBtnText}>SEND OTP</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              {demoOtp && (
                <View style={styles.demoBanner}>
                  <Ionicons name="information-circle" size={18} color={Colors.accent} />
                  <Text style={styles.demoText}>
                    {isOfflineOtp ? 'Offline Demo OTP: ' : 'Test OTP (MongoDB): '}
                    <Text style={styles.demoCode}>{demoOtp}</Text>
                  </Text>
                </View>
              )}

              <Text style={styles.label}>6-DIGIT OTP</Text>
              <TextInput
                style={styles.otpInput}
                placeholder="• • • • • •"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                value={otp}
                onChangeText={setOtp}
              />

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleVerifyOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.textOnDark} />
                ) : (
                  <Text style={styles.primaryBtnText}>VERIFY & CONTINUE</Text>
                )}
              </TouchableOpacity>

              <View style={styles.secondaryActions}>
                <TouchableOpacity
                  onPress={() => {
                    setStep('form');
                    setOtp('');
                  }}
                >
                  <Text style={styles.linkText}>Change Number</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSendOtp} disabled={loading}>
                  <Text style={styles.linkText}>Resend OTP</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.secondary },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  brandBox: { alignItems: 'center', marginBottom: Spacing.xl },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  brandTitle: { color: Colors.textOnDark, fontSize: 26, fontWeight: '900', letterSpacing: 1 },
  brandSub: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
  },
  cardTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  cardSub: { fontSize: 13, color: Colors.textSecondary, marginTop: 4, marginBottom: Spacing.md },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.7,
    marginTop: Spacing.md,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 50,
    backgroundColor: Colors.surfaceAlt,
    gap: 8,
  },
  prefix: { fontSize: 15, fontWeight: '800', color: Colors.secondary },
  input: { flex: 1, fontSize: 15, color: Colors.text, fontWeight: '600' },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  roleChip: {
    width: '48.5%',
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  roleChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  roleText: { fontSize: 13, fontWeight: '700', color: Colors.text },
  roleTextActive: { color: Colors.primaryDark },
  primaryBtn: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.primary,
    height: 54,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: Colors.textOnDark, fontSize: 16, fontWeight: '800' },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.accentLight,
    padding: 10,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
  },
  demoText: { fontSize: 13, color: Colors.text, fontWeight: '600' },
  demoCode: { fontWeight: '900', color: Colors.accent, fontSize: 15 },
  otpInput: {
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    height: 56,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 8,
    color: Colors.text,
  },
  secondaryActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
  },
  linkText: { fontSize: 13, fontWeight: '700', color: Colors.accent },
});
