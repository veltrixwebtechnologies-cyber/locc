import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export type DeliveryLocation = { label: string; latitude: number; longitude: number };
type LocationState = { location: DeliveryLocation | null; setLocation: (location: DeliveryLocation) => void };

export const useDeliveryLocation = create<LocationState>((set) => ({
  location: null,
  setLocation: (location) => { set({ location }); void SecureStore.setItemAsync('localshore-location', JSON.stringify(location)); },
}));

export async function restoreLocation() {
  try {
    const saved = await SecureStore.getItemAsync('localshore-location');
    if (!saved) return;
    const value: unknown = JSON.parse(saved);
    if (value && typeof value === 'object' && 'label' in value && 'latitude' in value && 'longitude' in value && typeof value.label === 'string' && typeof value.latitude === 'number' && typeof value.longitude === 'number') useDeliveryLocation.setState({ location: value as DeliveryLocation });
  } catch { /* Optional location cache can be cleared or unavailable. */ }
}
