import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/shared/lib/supabase';

export type TargetType = 'post' | 'comment' | 'user';
export const REASONS = ['spam', 'offensive', 'inappropriate', 'other'] as const;
export type Reason = (typeof REASONS)[number];

export type OpenReport = {
  target_type: TargetType;
  target_id: string;
  reports: number;
  reasons: Reason[];
  details: string[];
  first_reported_at: string;
  author_id: string | null;
  author_username: string | null;
  content: string | null;
  beer_name: string | null;
  post_id: string | null;
};

const reportsKey = ['moderation', 'reports'] as const;

export function useReportContent() {
  return useMutation({
    mutationFn: async (input: {
      targetType: TargetType;
      targetId: string;
      reason: Reason;
      details: string;
    }) => {
      const { error } = await supabase.rpc('report_content', {
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
        details: input.details.trim() || undefined,
      });
      if (error) throw error;
    },
  });
}

export function useAmIAdmin() {
  return useQuery({
    queryKey: ['moderation', 'am-i-admin'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('am_i_admin');
      if (error) throw error;
      return data === true;
    },
  });
}

export function useOpenReports() {
  return useQuery({
    queryKey: reportsKey,
    queryFn: async (): Promise<OpenReport[]> => {
      const { data, error } = await supabase.rpc('open_reports');
      if (error) throw error;
      return (data ?? []) as OpenReport[];
    },
  });
}

export function useResolveReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { targetType: TargetType; targetId: string; action: 'dismiss' | 'delete' }) => {
      const { error } = await supabase.rpc('resolve_report', {
        target_type: input.targetType,
        target_id: input.targetId,
        action: input.action,
      });
      if (error) throw error;
    },
    onSuccess: (_, input) => {
      queryClient.setQueryData<OpenReport[]>(reportsKey, (old) =>
        old?.filter((r) => !(r.target_type === input.targetType && r.target_id === input.targetId)),
      );
      // Deleted content disappears from feeds, posts and comments.
      if (input.action === 'delete') void queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}
