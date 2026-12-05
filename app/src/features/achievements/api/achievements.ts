import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type Achievement = {
  code: string;
  metric: string;
  icon: string;
  prestige: boolean;
  threshold: number;
  value: number;
  unlocked_at: string | null;
};

export type NewAchievement = { code: string; icon: string; unlocked_at: string };

// Under ['posts', …] so publishing a post (which invalidates ['posts']) refreshes them.
export const achievementsKey = (userId: string) => ['posts', 'achievements', userId] as const;
export const unseenAchievementsKey = ['posts', 'achievements', 'unseen'] as const;

/** Every achievement with progress; empty when I may not see this person's. */
export function useAchievements(userId: string) {
  return useQuery({
    queryKey: achievementsKey(userId),
    queryFn: async (): Promise<Achievement[]> => {
      const { data, error } = await supabase.rpc('user_achievement_list', { user_id: userId });
      if (error) throw error;
      return (data ?? []) as Achievement[];
    },
  });
}

export function useUnseenAchievements() {
  return useQuery({
    queryKey: unseenAchievementsKey,
    queryFn: async (): Promise<NewAchievement[]> => {
      const { data, error } = await supabase.rpc('unseen_achievements');
      if (error) throw error;
      return (data ?? []) as NewAchievement[];
    },
  });
}

export function useMarkAchievementsSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('mark_achievements_seen');
      if (error) throw error;
    },
    onMutate: () => queryClient.setQueryData(unseenAchievementsKey, []),
  });
}
