import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/ui';
import { supabase } from '@/services/supabase';
import { colors } from '@/theme';

export default function Verify() {
  const { phone, email } = useLocalSearchParams<{ phone?: string; email?: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  async function verify() {
    if ((!phone && !email) || !/^\d{6}$/.test(code)) { Alert.alert('Check your code', 'Enter the 6 digit verification code.'); return; }
    setBusy(true);
    const { error } = phone ? await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' }) : await supabase.auth.verifyOtp({ email: email!, token: code, type: 'email' });
    setBusy(false);
    if (error) Alert.alert('Verification failed', error.message);
    else router.replace('/(tabs)');
  }
  return <SafeAreaView style={styles.screen}><View style={styles.content}><Text style={styles.mark}>✦ LocalShore</Text><Text style={styles.title}>Verify your code</Text><Text style={styles.description}>Enter the code sent to {phone || email || 'your account'}.</Text><TextInput accessibilityLabel="6 digit verification code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete={phone ? 'sms-otp' : 'one-time-code'} placeholder="••••••" placeholderTextColor={colors.muted} style={styles.input} /><ActionButton title={busy ? 'Verifying…' : 'Verify and continue'} onPress={verify} disabled={busy} /></View></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.canvas }, content: { padding: 26, paddingTop: 84 }, mark: { color: colors.orchid, fontSize: 21, fontWeight: '900' }, title: { color: colors.ink, fontSize: 30, fontWeight: '900', marginTop: 45 }, description: { color: colors.muted, fontSize: 15, marginTop: 8, marginBottom: 30 }, input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 15, height: 65, textAlign: 'center', letterSpacing: 14, fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: 17 } });
