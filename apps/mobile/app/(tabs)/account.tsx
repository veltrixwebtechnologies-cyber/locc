import { router } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, ScreenHeader } from '@/components/ui';
import { supabase } from '@/services/supabase';
import { useSession } from '@/state/session';
import { colors } from '@/theme';

export default function Account() {
  const user = useSession(s => s.user);
  const ready = useSession(s => s.ready);
  async function signOut() { const { error } = await supabase.auth.signOut(); if (error) Alert.alert('Sign out failed', error.message); }
  return <ScrollView><ScreenHeader eyebrow="YOUR LOCALSHORE" title="Account" /><View style={styles.card}>
    <Text style={styles.initial}>{user ? (user.phone || user.email || 'L').slice(0, 1).toUpperCase() : '✦'}</Text>
    <Text style={styles.title}>{!ready ? 'Loading account…' : user ? 'Welcome back' : 'Welcome to LocalShore'}</Text><Text style={styles.detail}>{user ? user.phone || user.email || 'Signed in' : 'Sign in to keep your account in sync across devices.'}</Text>
    <View style={{ marginTop: 22 }}><ActionButton title={user ? 'Sign out' : 'Sign in'} onPress={user ? signOut : () => router.push('/sign-in')} secondary={!!user} /></View>
  </View><View style={styles.info}><Text style={styles.infoTitle}>Shopping features</Text><Text style={styles.infoText}>Cart, checkout, orders and payments will be enabled after the existing backend payment and authorization contracts pass staging verification.</Text></View></ScrollView>;
}
const styles = StyleSheet.create({ card: { margin: 16, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, padding: 22 }, initial: { width: 54, height: 54, borderRadius: 17, overflow: 'hidden', textAlign: 'center', textAlignVertical: 'center', backgroundColor: colors.orchidPale, color: colors.orchid, fontSize: 27, fontWeight: '900' }, title: { color: colors.ink, fontSize: 22, fontWeight: '900', marginTop: 16 }, detail: { color: colors.muted, fontSize: 14, marginTop: 5 }, info: { margin: 16, padding: 20, borderRadius: 18, backgroundColor: colors.orchidPale }, infoTitle: { color: colors.ink, fontWeight: '800', fontSize: 16 }, infoText: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 7 } });
