import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from '@/shared/lib/supabase';

import { notificationHref } from './href';

export type PushStatus = 'granted' | 'denied' | 'unavailable';

let currentToken: string | null = null;

async function register(language: string): Promise<PushStatus> {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    const { error } = await supabase.rpc('register_push_token', { token, platform: Platform.OS, language });
    if (error) return 'unavailable';
    currentToken = token;
    return 'granted';
  } catch {
    return 'unavailable';
  }
}

/** Asks for permission (if needed) and registers this device for my pushes. */
export async function enablePush(language: string): Promise<PushStatus> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return 'denied';
  return register(language);
}

/** Whether pushes are allowed on this device, without asking. */
export async function pushPermission(): Promise<PushStatus> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/** Signing out: this device stops getting the pushes of the account. */
export async function forgetThisDevice(): Promise<void> {
  if (!currentToken) return;
  await supabase.rpc('unregister_push_token', { token: currentToken });
  currentToken = null;
}

/** While signed in: keep the token fresh (language may change) and open what a tapped push is about. */
export function usePushNotifications(language: string) {
  useEffect(() => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        type?: string;
        postId?: string | null;
        actorId?: string | null;
      };
      if (!data?.type) return;
      router.push(
        notificationHref({
          type: data.type as never,
          post_id: data.postId ?? null,
          actor_id: data.actorId ?? null,
        }) as never,
      );
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    void pushPermission().then((status) => {
      if (status === 'granted') void register(language);
    });
  }, [language]);
}
