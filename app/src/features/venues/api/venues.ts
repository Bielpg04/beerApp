import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { Position } from '../lib/location';

export type VenueKind = 'bar' | 'pub' | 'biergarten' | 'brewery' | 'other';
export type Bounds = { west: number; south: number; east: number; north: number };
export type VenuePoint = { id: string; name: string; kind: VenueKind; lng: number; lat: number };
export type VenueRow = {
  id: string;
  name: string;
  kind: VenueKind;
  address: string | null;
  distanceM: number | null;
};

export const venuesKey = ['venues'] as const;

/** Asks the server to fill the venues of an area from OpenStreetMap (cells already synced are skipped). */
export function useSyncVenues() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bounds: Bounds) => {
      const { data, error } = await supabase.functions.invoke('venues-sync', { body: bounds });
      if (error) throw error;
      return data as { synced: number; skipped: number; error?: string };
    },
    onSuccess: (result) => {
      if (result?.synced) void queryClient.invalidateQueries({ queryKey: venuesKey });
    },
  });
}

export type MapFilters = { beerId?: string; serving?: 'tap' | 'bottle' | 'can'; friendsOnly?: boolean };

export function useVenuesInBbox(bounds: Bounds | null, filters: MapFilters = {}) {
  return useQuery({
    queryKey: [...venuesKey, 'bbox', bounds, filters],
    enabled: bounds !== null,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<VenuePoint[]> => {
      const b = bounds!;
      const args: {
        west: number;
        south: number;
        east: number;
        north: number;
        beer_id?: string;
        serving?: string;
        friends_only?: boolean;
      } = { west: b.west, south: b.south, east: b.east, north: b.north };
      if (filters.beerId) args.beer_id = filters.beerId;
      if (filters.serving) args.serving = filters.serving;
      if (filters.friendsOnly) args.friends_only = true;
      const { data, error } = await supabase.rpc('venues_in_bbox', args);
      if (error) throw error;
      return (data ?? []) as VenuePoint[];
    },
  });
}

export function useVenuesNear(position: Position | null) {
  return useQuery({
    queryKey: [...venuesKey, 'near', position],
    enabled: position !== null,
    queryFn: async (): Promise<VenueRow[]> => {
      const { data, error } = await supabase.rpc('venues_near', {
        lng: position!.lng,
        lat: position!.lat,
        radius_m: 300,
      });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind as VenueKind,
        address: r.address,
        distanceM: r.distance_m,
      }));
    },
  });
}

export function useSearchVenues(q: string, position: Position | null) {
  const term = q.trim();
  return useQuery({
    queryKey: [...venuesKey, 'search', term, position],
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<VenueRow[]> => {
      const args = position ? { q: term, lng: position.lng, lat: position.lat } : { q: term };
      const { data, error } = await supabase.rpc('search_venues', args);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind as VenueKind,
        address: [r.address, r.city].filter(Boolean).join(', ') || null,
        distanceM: r.distance_m,
      }));
    },
  });
}

/** Adds a venue where I am; if one with a similar name is right there, resolves to that one. */
export function useCreateVenue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, position }: { name: string; position: Position }): Promise<string> => {
      const { data, error } = await supabase.rpc('create_venue', {
        name: name.trim(),
        lng: position.lng,
        lat: position.lat,
      });
      if (error?.message === 'venue_exists' && error.details) return error.details;
      if (error || !data) throw new Error(error?.message ?? 'create_failed');
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: venuesKey }),
  });
}
