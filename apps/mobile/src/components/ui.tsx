import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { MapPin, Store } from 'lucide-react-native';
import type { Shop } from '@/services/catalog';
import { colors, space } from '@/theme';

export function ScreenHeader({ title, eyebrow, right }: { title: string; eyebrow?: string; right?: ReactNode }) {
  return <View style={styles.header}><View style={{ flex: 1 }}>{eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}<Text style={styles.title}>{title}</Text></View>{right}</View>;
}
export function ActionButton({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && { opacity: 0.55 }]}><Text style={[styles.buttonText, secondary && { color: colors.orchid }]}>{title}</Text></Pressable>;
}
export function StateView({ title, detail, loading = false, action }: { title: string; detail?: string; loading?: boolean; action?: ReactNode }) {
  return <View style={styles.state}>{loading ? <ActivityIndicator color={colors.orchid} size="large" /> : <Store color={colors.orchid} size={34} />}<Text style={styles.stateTitle}>{title}</Text>{detail ? <Text style={styles.stateDetail}>{detail}</Text> : null}{action}</View>;
}
export function ShopCard({ shop }: { shop: Shop }) {
  return <View style={styles.card}>{shop.imageUrl ? <Image source={{ uri: shop.imageUrl }} style={styles.image} contentFit="cover" transition={180} /> : <View style={[styles.image, styles.fallback]}><Store color={colors.orchid} size={38} /></View>}
    <View style={styles.cardBody}><View style={styles.cardTop}><Text numberOfLines={1} style={styles.shopName}>{shop.name}</Text><View style={[styles.badge, !shop.isOpen && { backgroundColor: '#F3F0F4' }]}><Text style={[styles.badgeText, !shop.isOpen && { color: colors.muted }]}>{shop.isOpen ? 'OPEN' : 'CLOSED'}</Text></View></View>
      <Text style={styles.category}>{shop.category}</Text><View style={styles.distance}><MapPin color={colors.muted} size={14} /><Text style={styles.distanceText}>{shop.distanceKm.toFixed(1)} km away</Text></View></View></View>;
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.lg },
  eyebrow: { color: colors.orchid, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 4 }, title: { color: colors.ink, fontSize: 27, fontWeight: '800', letterSpacing: -0.7 },
  button: { backgroundColor: colors.orchid, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, secondary: { backgroundColor: colors.orchidPale }, buttonText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  state: { minHeight: 240, padding: 30, alignItems: 'center', justifyContent: 'center', gap: 12 }, stateTitle: { color: colors.ink, fontWeight: '800', fontSize: 19, textAlign: 'center' }, stateDetail: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 21 },
  card: { backgroundColor: colors.white, borderRadius: 22, marginHorizontal: space.lg, marginBottom: space.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }, image: { width: '100%', height: 148 }, fallback: { backgroundColor: colors.orchidPale, alignItems: 'center', justifyContent: 'center' }, cardBody: { padding: 16 }, cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 }, shopName: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.ink }, category: { fontSize: 13, color: colors.muted, marginTop: 3 }, badge: { backgroundColor: '#E7F7F0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }, badgeText: { fontSize: 10, fontWeight: '800', color: colors.success }, distance: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 }, distanceText: { fontSize: 12, color: colors.muted },
});
