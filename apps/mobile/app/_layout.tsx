import { useEffect } from 'react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, Platform, View, Text } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { startSession } from '@/state/session';
import { colors } from '@/theme';
import { restoreLocation } from '@/state/location';
import { ActionButton } from '@/components/ui';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: 300_000, retry: 2, refetchOnReconnect: true } } });

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: colors.canvas, gap: 15 }}><Text style={{ color: colors.orchid, fontSize: 45 }}>✦</Text><Text style={{ color: colors.ink, fontSize: 23, fontWeight: '900', textAlign: 'center' }}>Something went wrong</Text><Text style={{ color: colors.muted, textAlign: 'center' }}>Please try loading this screen again.</Text><ActionButton title="Try again" onPress={retry} /></View>;
}

export default function RootLayout() {
  useEffect(() => {
    startSession();
    void restoreLocation();
    const unsubscribeNetwork = NetInfo.addEventListener(state => onlineManager.setOnline(state.isConnected !== false && state.isInternetReachable !== false));
    const listener = AppState.addEventListener('change', (state) => {
      if (Platform.OS !== 'web') focusManager.setFocused(state === 'active');
    });
    return () => { listener.remove(); unsubscribeNetwork(); };
  }, []);
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><QueryClientProvider client={queryClient}>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />
  </QueryClientProvider></SafeAreaProvider></GestureHandlerRootView>;
}
