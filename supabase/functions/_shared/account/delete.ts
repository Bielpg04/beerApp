// Deleting an account (US-1402): first every file under <userId>/ in the user buckets, then the
// auth user (the database cascades from there). If the files fail, the user is kept so the
// person can try again instead of leaving orphaned photos behind.

export const BUCKETS = ['avatars', 'post-photos'] as const;

export interface StorageEntry {
  name: string;
  isFolder: boolean;
}

export interface AccountDeps {
  list(bucket: string, prefix: string, offset: number, limit: number): Promise<StorageEntry[]>;
  remove(bucket: string, paths: string[]): Promise<void>;
  deleteUser(userId: string): Promise<void>;
}

async function filesUnder(
  deps: AccountDeps,
  bucket: string,
  prefix: string,
  pageSize: number,
): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await deps.list(bucket, prefix, offset, pageSize);
    for (const entry of page) {
      const path = `${prefix}/${entry.name}`;
      if (entry.isFolder) files.push(...(await filesUnder(deps, bucket, path, pageSize)));
      else files.push(path);
    }
    if (page.length < pageSize) return files;
  }
}

export async function deleteAccount(
  userId: string,
  deps: AccountDeps,
  { pageSize = 1000 }: { pageSize?: number } = {},
): Promise<{ files: number }> {
  let count = 0;
  for (const bucket of BUCKETS) {
    const files = await filesUnder(deps, bucket, userId, pageSize);
    for (let i = 0; i < files.length; i += pageSize) {
      await deps.remove(bucket, files.slice(i, i + pageSize));
    }
    count += files.length;
  }
  await deps.deleteUser(userId);
  return { files: count };
}
