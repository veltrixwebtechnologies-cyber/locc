import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Search as SearchIcon } from 'lucide-react-native';
import { ActionButton, ScreenHeader, ShopCard, StateView } from '@/components/ui';
import { findProducts, findShops, type CatalogProduct, type Shop } from '@/services/catalog';
import { backendConfigured } from '@/services/supabase';
import { useDeliveryLocation } from '@/state/location';
import { colors } from '@/theme';

export default function SearchScreen() {
  const location = useDeliveryLocation(s => s.location);
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => { const timer = setTimeout(() => setQuery(input.trim()), 350); return () => clearTimeout(timer); }, [input]);
  const shops = useInfiniteQuery({ queryKey: ['search-shops', location, query], initialPageParam: 0, queryFn: ({ pageParam }) => findShops(location!, query, pageParam), getNextPageParam: (last, pages) => last.length === 20 ? pages.length * 20 : undefined, enabled: !!location && !!query && backendConfigured });
  const products = useInfiniteQuery({ queryKey: ['search-products', location, query], initialPageParam: 0, queryFn: ({ pageParam }) => findProducts(location!, query, pageParam), getNextPageParam: (last, pages) => last.length === 20 ? pages.length * 20 : undefined, enabled: !!location && !!query && backendConfigured });
  const results: ({ kind: 'shop'; value: Shop } | { kind: 'product'; value: CatalogProduct })[] = [
    ...(shops.data?.pages.flat().map(value => ({ kind: 'shop' as const, value })) ?? []),
    ...(products.data?.pages.flat().map(value => ({ kind: 'product' as const, value })) ?? []),
  ];
  return <FlatList data={results} keyExtractor={item => `${item.kind}-${item.value.id}`} renderItem={({ item }) => item.kind === 'shop' ? <ShopCard shop={item.value} /> : <View style={styles.product}>{item.value.imageUrl ? <Image source={{ uri: item.value.imageUrl }} contentFit="cover" style={styles.productImage} /> : <View style={[styles.productImage, { backgroundColor: colors.orchidPale }]} />}<View style={{ flex: 1 }}><Text style={styles.productName}>{item.value.name}</Text><Text style={styles.productMeta}>{item.value.category || 'Local product'}</Text><Text style={styles.price}>₹{item.value.price.toFixed(0)}</Text></View></View>}
    onEndReached={() => { if (shops.hasNextPage && !shops.isFetchingNextPage) shops.fetchNextPage(); if (products.hasNextPage && !products.isFetchingNextPage) products.fetchNextPage(); }} onEndReachedThreshold={0.4}
    ListHeaderComponent={<><ScreenHeader eyebrow="FIND YOUR FAVOURITES" title="Search LocalShore" /><View style={styles.inputWrap}><SearchIcon size={20} color={colors.muted} /><TextInput accessibilityLabel="Search shops and products" autoCapitalize="none" placeholder="Shops, products, anything local" placeholderTextColor={colors.muted} value={input} onChangeText={setInput} style={styles.input} returnKeyType="search" /></View>{query ? <Text style={styles.resultsTitle}>Results for “{query}”</Text> : null}</>}
    ListEmptyComponent={!backendConfigured ? <StateView title="Backend setup needed" detail="Set the mobile public Supabase environment variables." /> : !location ? <StateView title="Choose your area" action={<ActionButton title="Choose location" onPress={() => router.push('/location')} />} /> : !query ? <StateView title="Search your neighbourhood" detail="Find real local shops and products around you." /> : shops.isPending || products.isPending ? <StateView title="Searching" loading /> : shops.isError || products.isError ? <StateView title="Search unavailable" detail="Check your connection and try again." /> : <StateView title="Nothing matched" detail="Try a different search term." />} />;
}
const styles = StyleSheet.create({ inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, borderRadius: 15, paddingHorizontal: 14 }, input: { flex: 1, height: 50, fontSize: 15, color: colors.ink }, resultsTitle: { marginHorizontal: 20, marginVertical: 18, fontSize: 16, fontWeight: '800', color: colors.ink }, product: { flexDirection: 'row', backgroundColor: colors.white, marginHorizontal: 16, marginBottom: 10, borderRadius: 18, padding: 10, gap: 13, borderWidth: 1, borderColor: colors.border }, productImage: { width: 82, height: 82, borderRadius: 12 }, productName: { color: colors.ink, fontWeight: '800', fontSize: 15 }, productMeta: { color: colors.muted, fontSize: 12, marginTop: 4 }, price: { color: colors.orchid, fontWeight: '800', fontSize: 16, marginTop: 8 } });
