import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { ArrowLeft, Crosshair, MapPin } from 'lucide-react-native';
import { useDeliveryLocation } from '@/state/location';
import { colors } from '@/theme';

const areas = [
  { label: 'Coimbatore, Tamil Nadu', latitude: 11.0168, longitude: 76.9558 },
  { label: 'Bengaluru, Karnataka', latitude: 12.9716, longitude: 77.5946 },
  { label: 'Chennai, Tamil Nadu', latitude: 13.0827, longitude: 80.2707 },
];
export default function LocationScreen() {
  const setLocation = useDeliveryLocation(s => s.setLocation);
  const [locating, setLocating] = useState(false);
  async function useCurrentLocation() {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') { Alert.alert('Location permission needed', 'Choose an area below or allow location access in Settings.'); return; }
      const result = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ label: 'Current location', latitude: result.coords.latitude, longitude: result.coords.longitude });
      router.back();
    } catch { Alert.alert('Location unavailable', 'Choose an area below or try again.'); }
    finally { setLocating(false); }
  }
  return <SafeAreaView style={styles.screen}><Pressable onPress={() => router.back()} style={styles.back}><ArrowLeft color={colors.ink} size={22} /></Pressable><View style={styles.body}>
    <View style={styles.icon}><MapPin color={colors.orchid} size={34} /></View><Text style={styles.title}>Where should we look?</Text><Text style={styles.subtitle}>Your location helps us find local shops and products available around you.</Text>
    <Pressable style={styles.current} onPress={useCurrentLocation} disabled={locating}>{locating ? <ActivityIndicator color={colors.white} /> : <Crosshair color={colors.white} size={20} />}<Text style={styles.currentText}>{locating ? 'Finding your location…' : 'Use my current location'}</Text></Pressable>
    <Text style={styles.label}>OR CHOOSE AN AREA</Text>{areas.map(area => <Pressable key={area.label} style={styles.area} onPress={() => { setLocation(area); router.back(); }}><MapPin color={colors.orchid} size={18} /><Text style={styles.areaText}>{area.label}</Text></Pressable>)}
    <Text style={styles.note}>We use these city centres to start discovery. Choose your precise location for nearby results.</Text>
  </View></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.canvas }, back: { padding: 21 }, body: { paddingHorizontal: 24, paddingTop: 28 }, icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.orchidPale }, title: { fontSize: 29, fontWeight: '900', color: colors.ink, marginTop: 22 }, subtitle: { fontSize: 15, color: colors.muted, lineHeight: 23, marginTop: 9 }, current: { marginTop: 32, padding: 17, borderRadius: 17, backgroundColor: colors.orchid, flexDirection: 'row', justifyContent: 'center', gap: 9, alignItems: 'center' }, currentText: { color: colors.white, fontSize: 15, fontWeight: '800' }, label: { color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 34, marginBottom: 10 }, area: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderColor: colors.border }, areaText: { color: colors.ink, fontSize: 16, fontWeight: '700' }, note: { color: colors.muted, lineHeight: 19, fontSize: 12, marginTop: 22 } });
