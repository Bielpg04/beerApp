import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { DEMO_LINES, DEMO_USERS, demoPosts, drunkAt } from './data.ts';

const DAYS_OF_A_WEEK = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 21 + i, 9, 30));

test('whatever the day it runs, past posts are in the evening and mostly at weekends', () => {
  for (const now of DAYS_OF_A_WEEK) {
    const posts = demoPosts(now).map((post) => ({ post, at: drunkAt(post, now) }));
    assert.ok(posts.every(({ at }) => at < now));
    const past = posts.filter(({ post }) => post.hoursAgo >= 24);
    assert.ok(past.every(({ at }) => at.getHours() >= 19));
    const weekend = past.filter(({ at }) => at.getDay() === 0 || at.getDay() === 6);
    assert.ok(
      weekend.length > past.length / 2,
      `${weekend.length} of ${past.length} on ${now.toDateString()}`,
    );
  }
});

test('every post points to a user, photo, caption and comment that exist, in every language', () => {
  const users = DEMO_USERS.map((u) => u.username);
  for (const post of demoPosts(DAYS_OF_A_WEEK[0]!)) {
    assert.ok(
      [post.by, ...(post.with ?? []), ...Object.keys(post.reactions ?? {})].every((u) => users.includes(u)),
    );
    if (post.photo) assert.ok(existsSync(new URL(`photos/${post.photo}.jpg`, import.meta.url)), post.photo);
    for (const { captions, comments } of Object.values(DEMO_LINES)) {
      if (post.line !== undefined) assert.ok(captions[post.line]);
      for (const [user, line] of post.comments ?? []) assert.ok(users.includes(user) && comments[line]);
    }
  }
});
