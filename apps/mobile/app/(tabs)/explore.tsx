import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList } from 'react-native';
import { ActionButton, ScreenHeader, ShopCard, StateView } from '@/components/ui';
import { findShops, type Shop } from '@/services/catalog';
import { backendConfigured } from '@/services/supabase';
import { useDeliveryLocation } from '@/state/location';

export default function Explore() {
  const location = useDeliveryLocation(s => s.location);
  const shops = useInfiniteQuery({ queryKey: ['explore-shops', location], initialPageParam: 0, queryFn: ({ pageParam }) => findShops(location!, '', pageParam), getNextPageParam: (last, pages) => last.length === 20 ? pages.length * 20 : undefined, enabled: !!location && backendConfigured });
  return <FlatList<Shop> data={shops.data?.pages.flat() ?? []} keyExtractor={item => item.id} renderItem={({ item }) => <ShopCard shop={item} />}
    onEndReached={() => { if (shops.hasNextPage && !shops.isFetchingNextPage) shops.fetchNextPage(); }} onEndReachedThreshold={0.4}
    refreshing={shops.isRefetching && !shops.isFetchingNextPage} onRefresh={() => shops.refetch()} ListHeaderComponent={<ScreenHeader eyebrow="EXPLORE LOCAL" title="Around your area" />}
    ListEmptyComponent={!backendConfigured ? <StateView title="Backend setup needed" detail="Set the mobile public Supabase environment variables." /> : !location ? <StateView title="Choose your area" detail="We use your location to find nearby local shops." action={<ActionButton title="Choose location" onPress={() => router.push('/location')} />} /> : shops.isPending ? <StateView title="Loading local shops" loading /> : shops.isError ? <StateView title="Could not load shops" action={<ActionButton title="Try again" onPress={() => shops.refetch()} />} /> : <StateView title="No shops found here" detail="Try another area." />}
    ListFooterComponent={shops.isFetchingNextPage ? <StateView title="Loading more" loading /> : undefined} />;
}
