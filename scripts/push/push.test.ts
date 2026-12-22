import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  deadTokens,
  dispatchPush,
  pushText,
  type DispatchDeps,
  type NotificationRecord,
} from '../../supabase/functions/_shared/push/messages.ts';

const record = (over: Partial<NotificationRecord> = {}): NotificationRecord => ({
  id: 'n1',
  user_id: 'u1',
  type: 'comment',
  actor_id: 'a1',
  post_id: 'p1',
  comment_id: 'c1',
  achievement_code: null,
  ...over,
});

test('writes the text in the recipient language', () => {
  assert.deepEqual(pushText('comment', 'ca', { actor: 'Anna', beer: 'Moritz' }), {
    title: 'Anna',
    body: 'Ha comentat la teva Moritz',
  });
  assert.equal(pushText('comment', 'es', { actor: 'Anna', beer: 'Moritz' }).body, 'Ha comentado tu Moritz');
  assert.equal(pushText('comment', 'en', { actor: 'Anna', beer: 'Moritz' }).body, 'Commented on your Moritz');
});

test('has a text for every type, and falls back to Catalan', () => {
  for (const type of [
    'friend_request',
    'friend_accepted',
    'reaction',
    'comment',
    'reply',
    'tag',
    'achievement',
  ] as const) {
    const t = pushText(type, 'xx', { actor: 'Anna', beer: 'Moritz', icon: '🍺' });
    assert.ok(t.title.length > 0 && t.body.length > 0, type);
  }
  assert.equal(pushText('friend_request', 'xx', { actor: 'Anna' }).body, 'Vol ser el teu amic');
});

test('a post without a beer name still reads well', () => {
  assert.equal(pushText('reaction', 'en', { actor: 'Anna' }).body, 'Reacted to your beer');
});

test('finds the tokens Expo says are gone', () => {
  const tickets = [
    { status: 'ok', id: 'x' },
    { status: 'error', details: { error: 'DeviceNotRegistered' } },
    { status: 'error', details: { error: 'MessageRateExceeded' } },
  ];
  assert.deepEqual(deadTokens(tickets, ['t1', 't2', 't3']), ['t2']);
});

const deps = (over: Partial<DispatchDeps> = {}) => {
  const calls = { sent: [] as unknown[], forgotten: [] as string[][] };
  const d: DispatchDeps = {
    async targets() {
      return [
        { token: 'ExponentPushToken[1]', language: 'en' },
        { token: 'ExponentPushToken[2]', language: 'ca' },
      ];
    },
    async names() {
      return { actor: 'Anna', beer: 'Moritz' };
    },
    async send(messages) {
      calls.sent.push(...messages);
      return messages.map((_, i) =>
        i === 1 ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok' },
      );
    },
    async forget(tokens) {
      calls.forgotten.push(tokens);
    },
    ...over,
  };
  return { d, calls };
};

test('sends one message per device, in its language, with what to open', async () => {
  const { d, calls } = deps();
  const result = await dispatchPush(record(), d);
  assert.equal(result.sent, 2);
  assert.deepEqual(calls.sent[0], {
    to: 'ExponentPushToken[1]',
    title: 'Anna',
    body: 'Commented on your Moritz',
    sound: 'default',
    data: { notificationId: 'n1', type: 'comment', postId: 'p1', actorId: 'a1', achievementCode: null },
  });
  assert.equal((calls.sent[1] as { body: string }).body, 'Ha comentat la teva Moritz');
});

test('forgets the tokens that are gone', async () => {
  const { d, calls } = deps();
  await dispatchPush(record(), d);
  assert.deepEqual(calls.forgotten, [['ExponentPushToken[2]']]);
});

test('does nothing when the recipient has no devices or turned the type off', async () => {
  const { d, calls } = deps({ targets: async () => [] });
  assert.deepEqual(await dispatchPush(record(), d), { sent: 0 });
  assert.equal(calls.sent.length, 0);
});
