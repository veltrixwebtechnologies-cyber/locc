import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/ui';
import { backendConfigured, supabase } from '@/services/supabase';
import { colors } from '@/theme';

export default function SignIn() {
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [mode, setMode] = useState<'phone' | 'email'>('phone');
  const [busy, setBusy] = useState(false);
  async function sendCode() {
    const digits = phone.replace(/\D/g, '');
    if (mode === 'phone' && digits.length !== 10) { Alert.alert('Check phone number', 'Enter a 10 digit Indian mobile number.'); return; }
    if (mode === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { Alert.alert('Check email', 'Enter a valid email address.'); return; }
    if (!backendConfigured) { Alert.alert('Backend setup needed', 'Configure the mobile Supabase URL and publishable key.'); return; }
    setBusy(true);
    const formatted = `+91${digits}`;
    const { error } = mode === 'phone' ? await supabase.auth.signInWithOtp({ phone: formatted }) : await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase() });
    setBusy(false);
    if (error) Alert.alert('Could not send code', error.code === 'phone_provider_disabled' ? 'Phone SMS is disabled in the current Supabase project. Use email sign in for this preview.' : error.message);
    else router.push({ pathname: '/verify', params: mode === 'phone' ? { phone: formatted } : { email: email.trim().toLowerCase() } });
  }
  return <SafeAreaView style={styles.screen}><View style={styles.content}><Text style={styles.mark}>✦ LocalShore</Text><Text style={styles.title}>Welcome back</Text><Text style={styles.description}>Sign in to continue with your LocalShore account.</Text><Text style={styles.label}>{mode === 'phone' ? 'MOBILE NUMBER' : 'EMAIL ADDRESS'}</Text><View style={styles.inputRow}>{mode === 'phone' ? <Text style={styles.prefix}>+91</Text> : null}<TextInput value={mode === 'phone' ? phone : email} onChangeText={mode === 'phone' ? setPhone : setEmail} keyboardType={mode === 'phone' ? 'phone-pad' : 'email-address'} maxLength={mode === 'phone' ? 10 : 254} placeholder={mode === 'phone' ? '98765 43210' : 'you@example.com'} placeholderTextColor={colors.muted} autoComplete={mode === 'phone' ? 'tel' : 'email'} autoCapitalize="none" style={styles.input} /></View><ActionButton title={busy ? 'Sending code…' : 'Continue'} onPress={sendCode} disabled={busy} /><Pressable onPress={() => setMode(mode === 'phone' ? 'email' : 'phone')} style={styles.switch}><Text style={styles.switchText}>{mode === 'phone' ? 'Use email instead' : 'Use phone instead'}</Text></Pressable><Text style={styles.foot}>{mode === 'phone' ? 'SMS is currently disabled in the existing Supabase project. Email sign in is available for the preview.' : 'We will send a one time verification code to your email.'}</Text></View></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.canvas }, content: { padding: 26, paddingTop: 84 }, mark: { color: colors.orchid, fontSize: 21, fontWeight: '900' }, title: { color: colors.ink, fontSize: 33, fontWeight: '900', marginTop: 45 }, description: { color: colors.muted, fontSize: 15, marginTop: 8, marginBottom: 35 }, label: { color: colors.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 9 }, inputRow: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 15, height: 55, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, marginBottom: 17 }, prefix: { color: colors.ink, fontSize: 16, fontWeight: '800', marginRight: 12 }, input: { flex: 1, fontSize: 17, color: colors.ink }, switch: { alignItems: 'center', padding: 18 }, switchText: { color: colors.orchid, fontWeight: '800' }, foot: { color: colors.muted, fontSize: 12, lineHeight: 19, marginTop: 7, textAlign: 'center' } });
