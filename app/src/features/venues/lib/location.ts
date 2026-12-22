import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';

export type Position = { lat: number; lng: number };

/** Asks for the location only when needed; null if the user says no or it can't be read. */
export async function getPosition(): Promise<Position | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return null;
  }
}

/** My position (asked when `enabled` turns true), reused for a minute. */
export function usePosition(enabled: boolean) {
  return useQuery({ queryKey: ['position'], enabled, staleTime: 60_000, retry: false, queryFn: getPosition });
}

/** A square around a point, for syncing the venues near me. */
export function boundsAround(p: Position, delta = 0.01) {
  return { west: p.lng - delta, south: p.lat - delta, east: p.lng + delta, north: p.lat + delta };
}

/** My position only if the user already allowed it (never asks). */
export async function getKnownPosition(): Promise<Position | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return null;
  }
}

export function useKnownPosition() {
  return useQuery({
    queryKey: ['position', 'known'],
    staleTime: 60_000,
    retry: false,
    queryFn: getKnownPosition,
  });
}
