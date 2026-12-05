import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

import type { AppNotification, NotificationType } from '../types';

const PAGE = 30;
export const notificationsKey = ['notifications'] as const;

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: [...notificationsKey, 'list'],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<AppNotification[]> => {
      const { data, error } = await supabase.rpc('my_notifications', {
        before: pageParam ?? undefined,
        max: PAGE,
      });
      if (error) throw error;
      return (data ?? []) as AppNotification[];
    },
    getNextPageParam: (last) => (last.length === PAGE ? last.at(-1)?.created_at : undefined),
  });
}

export function useUnreadNotifications() {
  return useQuery({
    queryKey: [...notificationsKey, 'unread'],
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('unread_notifications');
      if (error) throw error;
      return data ?? 0;
    },
    refetchInterval: 60_000,
  });
}

/** Marks these (or, with null, all) as read. */
export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[] | null) => {
      const { error } = await supabase.rpc('mark_notifications_read', { ids: ids as string[] });
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });
}

export type Preference = { type: NotificationType; push: boolean };

export function useNotificationPreferences() {
  return useQuery({
    queryKey: [...notificationsKey, 'preferences'],
    queryFn: async (): Promise<Preference[]> => {
      const { data, error } = await supabase.rpc('my_notification_preferences');
      if (error) throw error;
      return (data ?? []) as Preference[];
    },
  });
}

export function useSetNotificationPreference() {
  const queryClient = useQueryClient();
  const key = [...notificationsKey, 'preferences'];
  return useMutation({
    mutationFn: async ({ type, push }: Preference) => {
      const { error } = await supabase.rpc('set_notification_preference', { type, push });
      if (error) throw error;
    },
    onMutate: ({ type, push }) =>
      queryClient.setQueryData<Preference[]>(key, (old) =>
        old?.map((p) => (p.type === type ? { ...p, push } : p)),
      ),
    onError: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
