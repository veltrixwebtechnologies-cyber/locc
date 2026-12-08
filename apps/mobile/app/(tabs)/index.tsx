import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, MapPin, Search, Sparkles } from 'lucide-react-native';
import { ActionButton, ShopCard, StateView } from '@/components/ui';
import { findShops, type Shop } from '@/services/catalog';
import { backendConfigured } from '@/services/supabase';
import { useDeliveryLocation } from '@/state/location';
import { colors } from '@/theme';

export default function Home() {
  const location = useDeliveryLocation(s => s.location);
  const shops = useQuery({ queryKey: ['home-shops', location], queryFn: () => findShops(location!), enabled: !!location && backendConfigured });
  return <FlatList<Shop> data={shops.data ?? []} keyExtractor={item => item.id} renderItem={({ item }) => <ShopCard shop={item} />} contentContainerStyle={{ paddingBottom: 26 }}
    refreshing={shops.isRefetching} onRefresh={() => shops.refetch()} ListHeaderComponent={<>
      <View style={styles.top}><View style={styles.brand}><Text style={styles.brandMark}>✦</Text><Text style={styles.brandText}>LocalShore</Text></View><Text style={styles.topHint}>Your neighbourhood, closer</Text></View>
      <Pressable style={styles.location} onPress={() => router.push('/location')}><MapPin color={colors.orchid} size={20} /><View style={{ flex: 1 }}><Text style={styles.locationLabel}>DELIVERING NEAR</Text><Text style={styles.locationValue}>{location?.label || 'Choose your location'}</Text></View><ChevronDown color={colors.orchid} size={19} /></Pressable>
      <Pressable style={styles.search} onPress={() => router.push('/search')}><Search color={colors.muted} size={19} /><Text style={styles.searchText}>Search local shops and products</Text></Pressable>
      <View style={styles.hero}><View style={styles.heroIcon}><Sparkles color={colors.white} size={22} /></View><Text style={styles.heroTitle}>Good things are closer than you think.</Text><Text style={styles.heroBody}>Explore real shops in your neighbourhood, all in one place.</Text></View>
      <View style={styles.section}><Text style={styles.sectionTitle}>Shops near you</Text><Text style={styles.sectionSub}>Discover what your neighbourhood has to offer</Text></View>
    </>} ListEmptyComponent={!backendConfigured ? <StateView title="Connect your backend" detail="Add the public Supabase URL and publishable key to your mobile environment to load live shops." /> : !location ? <StateView title="Start with your location" detail="Choose a delivery area to see local shops." action={<ActionButton title="Choose location" onPress={() => router.push('/location')} />} /> : shops.isPending ? <StateView title="Finding nearby shops" loading /> : shops.isError ? <StateView title="Could not load shops" detail="Check your connection and try again." action={<ActionButton title="Try again" onPress={() => shops.refetch()} />} /> : <StateView title="No shops nearby yet" detail="Try another area or check back soon." />} />;
}
const styles = StyleSheet.create({
  top: { paddingHorizontal: 22, paddingTop: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, brand: { flexDirection: 'row', alignItems: 'center', gap: 5 }, brandMark: { color: colors.orchid, fontSize: 26, fontWeight: '900' }, brandText: { color: colors.orchid, fontSize: 21, fontWeight: '900', letterSpacing: -1 }, topHint: { color: colors.muted, fontSize: 10 },
  location: { marginHorizontal: 16, marginTop: 20, borderRadius: 17, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 15, flexDirection: 'row', gap: 10, alignItems: 'center' }, locationLabel: { fontSize: 10, fontWeight: '800', color: colors.muted, letterSpacing: 1 }, locationValue: { fontSize: 16, color: colors.ink, fontWeight: '800', marginTop: 3 },
  search: { marginHorizontal: 16, marginTop: 12, borderRadius: 16, backgroundColor: '#F1EEF3', padding: 15, flexDirection: 'row', alignItems: 'center', gap: 10 }, searchText: { color: colors.muted, fontSize: 14 },
  hero: { backgroundColor: colors.orchid, margin: 16, borderRadius: 25, padding: 24, minHeight: 170 }, heroIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFFFFF30', alignItems: 'center', justifyContent: 'center' }, heroTitle: { color: colors.white, fontSize: 24, fontWeight: '900', lineHeight: 28, marginTop: 12, maxWidth: 280 }, heroBody: { color: '#F8E6FA', fontSize: 12, lineHeight: 18, marginTop: 6 }, section: { paddingHorizontal: 20, paddingTop: 9, paddingBottom: 12 }, sectionTitle: { color: colors.ink, fontSize: 22, fontWeight: '900' }, sectionSub: { color: colors.muted, fontSize: 12, marginTop: 3 },
});
