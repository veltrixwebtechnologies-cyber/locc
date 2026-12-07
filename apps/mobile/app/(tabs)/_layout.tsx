import { Tabs } from 'expo-router';
import { House, Compass, Search, UserRound } from 'lucide-react-native';
import { colors } from '@/theme';

export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.orchid, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { height: 65, paddingTop: 6, borderTopColor: colors.border, backgroundColor: colors.white }, tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 4 } }}>
    <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <House size={21} color={color} /> }} />
    <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: ({ color }) => <Compass size={21} color={color} /> }} />
    <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: ({ color }) => <Search size={21} color={color} /> }} />
    <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color }) => <UserRound size={21} color={color} /> }} />
  </Tabs>;
}
