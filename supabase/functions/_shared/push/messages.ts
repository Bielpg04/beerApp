// Push messages for notifications (US-1302): the text in the recipient's language, one Expo message
// per device, and the tokens to forget when Expo says the device is gone.

export type NotificationType =
  'friend_request' | 'friend_accepted' | 'reaction' | 'comment' | 'reply' | 'tag' | 'achievement';

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: NotificationType;
  actor_id: string | null;
  post_id: string | null;
  comment_id: string | null;
  achievement_code: string | null;
}

export interface Names {
  actor?: string | null;
  beer?: string | null;
  icon?: string | null;
}

export interface PushTarget {
  token: string;
  language: string;
}

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  data: {
    notificationId: string;
    type: NotificationType;
    postId: string | null;
    actorId: string | null;
    achievementCode: string | null;
  };
}

export interface ExpoTicket {
  status: string;
  id?: string;
  details?: { error?: string };
}

type Language = 'ca' | 'es' | 'en';
type Texts = Record<NotificationType, (beer: string) => string>;

const fallbackBeer: Record<Language, string> = { ca: 'cervesa', es: 'cerveza', en: 'beer' };

const bodies: Record<Language, Texts> = {
  ca: {
    friend_request: () => 'Vol ser el teu amic',
    friend_accepted: () => 'Ha acceptat la teva sol·licitud',
    reaction: (b) => `Ha reaccionat a la teva ${b}`,
    comment: (b) => `Ha comentat la teva ${b}`,
    reply: () => 'Ha respost el teu comentari',
    tag: (b) => `T'ha etiquetat en una ${b}`,
    achievement: () => 'Has desbloquejat un assoliment nou',
  },
  es: {
    friend_request: () => 'Quiere ser tu amigo',
    friend_accepted: () => 'Ha aceptado tu solicitud',
    reaction: (b) => `Ha reaccionado a tu ${b}`,
    comment: (b) => `Ha comentado tu ${b}`,
    reply: () => 'Ha respondido a tu comentario',
    tag: (b) => `Te ha etiquetado en una ${b}`,
    achievement: () => 'Has desbloqueado un logro nuevo',
  },
  en: {
    friend_request: () => 'Wants to be your friend',
    friend_accepted: () => 'Accepted your friend request',
    reaction: (b) => `Reacted to your ${b}`,
    comment: (b) => `Commented on your ${b}`,
    reply: () => 'Replied to your comment',
    tag: (b) => `Tagged you in a ${b}`,
    achievement: () => 'You unlocked a new achievement',
  },
};

const appName = 'BeerApp';

export function pushText(
  type: NotificationType,
  language: string,
  names: Names,
): { title: string; body: string } {
  const lang: Language = language === 'es' || language === 'en' ? language : 'ca';
  const body = bodies[lang][type](names.beer || fallbackBeer[lang]);
  if (type === 'achievement') return { title: `${names.icon ?? '🏆'} ${appName}`, body };
  return { title: names.actor || appName, body };
}

/** The tokens whose ticket says the device is no longer registered (tickets come in the order sent). */
export function deadTokens(tickets: ExpoTicket[], tokens: string[]): string[] {
  return tokens.filter(
    (_, i) => tickets[i]?.status === 'error' && tickets[i]?.details?.error === 'DeviceNotRegistered',
  );
}

export interface DispatchDeps {
  targets(userId: string, type: NotificationType): Promise<PushTarget[]>;
  names(record: NotificationRecord): Promise<Names>;
  send(messages: ExpoMessage[]): Promise<ExpoTicket[]>;
  forget(tokens: string[]): Promise<void>;
}

export async function dispatchPush(
  record: NotificationRecord,
  deps: DispatchDeps,
): Promise<{ sent: number }> {
  const targets = await deps.targets(record.user_id, record.type);
  if (targets.length === 0) return { sent: 0 };
  const names = await deps.names(record);
  const messages: ExpoMessage[] = targets.map((t) => ({
    to: t.token,
    ...pushText(record.type, t.language, names),
    sound: 'default',
    data: {
      notificationId: record.id,
      type: record.type,
      postId: record.post_id,
      actorId: record.actor_id,
      achievementCode: record.achievement_code,
    },
  }));
  const tickets = await deps.send(messages);
  const gone = deadTokens(
    tickets,
    messages.map((m) => m.to),
  );
  if (gone.length > 0) await deps.forget(gone);
  return { sent: messages.length };
}
