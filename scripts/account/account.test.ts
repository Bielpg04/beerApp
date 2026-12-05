import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  BUCKETS,
  deleteAccount,
  type AccountDeps,
  type StorageEntry,
} from '../../supabase/functions/_shared/account/delete.ts';

function fakeStorage(files: Record<string, string[]>) {
  const calls = {
    removed: [] as [string, string[]][],
    deletedUser: null as string | null,
    order: [] as string[],
  };
  const deps: AccountDeps = {
    async list(bucket, prefix, offset, limit): Promise<StorageEntry[]> {
      const inFolder = (files[bucket] ?? []).filter((p) => p.startsWith(`${prefix}/`));
      const names = new Map<string, boolean>();
      for (const p of inFolder) {
        const rest = p.slice(prefix.length + 1);
        const [head, ...tail] = rest.split('/');
        names.set(head!, tail.length > 0);
      }
      return [...names].map(([name, isFolder]) => ({ name, isFolder })).slice(offset, offset + limit);
    },
    async remove(bucket, paths) {
      calls.removed.push([bucket, paths]);
      calls.order.push(`remove:${bucket}`);
    },
    async deleteUser(id) {
      calls.deletedUser = id;
      calls.order.push('deleteUser');
    },
  };
  return { deps, calls };
}

test('cleans both buckets', () => {
  assert.deepEqual(BUCKETS, ['avatars', 'post-photos']);
});

test('deletes my photos, then my user', async () => {
  const { deps, calls } = fakeStorage({
    avatars: ['u1/a.jpg', 'u2/b.jpg'],
    'post-photos': ['u1/p.jpg', 'u1/p_thumb.jpg', 'u2/x.jpg'],
  });
  const result = await deleteAccount('u1', deps);
  assert.deepEqual(result, { files: 3 });
  assert.deepEqual(calls.removed, [
    ['avatars', ['u1/a.jpg']],
    ['post-photos', ['u1/p.jpg', 'u1/p_thumb.jpg']],
  ]);
  assert.equal(calls.deletedUser, 'u1');
  assert.equal(calls.order.at(-1), 'deleteUser');
});

test('walks into folders and pages through long lists', async () => {
  const many = Array.from({ length: 250 }, (_, i) => `u1/${i}.jpg`);
  const { deps, calls } = fakeStorage({ 'post-photos': [...many, 'u1/old/1.jpg'] });
  const result = await deleteAccount('u1', deps, { pageSize: 100 });
  assert.equal(result.files, 251);
  const removed = calls.removed.flatMap(([, paths]) => paths);
  assert.ok(removed.includes('u1/old/1.jpg'));
  assert.equal(new Set(removed).size, 251);
});

test('deletes the user even with no files', async () => {
  const { deps, calls } = fakeStorage({});
  assert.deepEqual(await deleteAccount('u1', deps), { files: 0 });
  assert.deepEqual(calls.removed, []);
  assert.equal(calls.deletedUser, 'u1');
});

test('keeps the user if the files cannot be deleted, so it can be retried', async () => {
  const { deps, calls } = fakeStorage({ avatars: ['u1/a.jpg'] });
  deps.remove = async () => {
    throw new Error('storage down');
  };
  await assert.rejects(deleteAccount('u1', deps), /storage down/);
  assert.equal(calls.deletedUser, null);
});
