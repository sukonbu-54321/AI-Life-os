import { describe, it, expect, beforeEach, vi } from 'vitest';

// 使用しているAPIだけを持つ最小の IndexedDB / localStorage（依存パッケージを増やさないための代用）
const rows = new Map<string, any>();
const storage = new Map<string, string>();

function fakeRequest(result: unknown) {
  const request: any = { result };
  queueMicrotask(() => request.onsuccess?.());
  return request;
}

function fakeTransaction() {
  const transaction: any = {
    objectStore: () => ({
      getAll: () => fakeRequest([...rows.values()]),
      put: (row: any) => { rows.set(row.id, row); },
      delete: (id: string) => { rows.delete(id); },
      clear: () => { rows.clear(); },
    }),
  };
  queueMicrotask(() => transaction.oncomplete?.());
  return transaction;
}

vi.stubGlobal('window', { addEventListener: () => {}, dispatchEvent: () => true });
vi.stubGlobal('navigator', { onLine: true });
vi.stubGlobal('indexedDB', { open: () => fakeRequest({ transaction: fakeTransaction }) });
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); },
});

const { pendingSyncService } = await import('../services/pending_sync_service');

const tokenFor = (userId: number) =>
  ['h', Buffer.from(JSON.stringify({ user_id: userId, username: 'Guest' })).toString('base64url'), 's'].join('.');
const login = (userId: number) => storage.set('my_life_os_token', tokenFor(userId));
const logout = () => storage.delete('my_life_os_token');
const expense = (amount: number) => ({ amount, category: '食費' });

describe('未送信ログのユーザー分離', () => {
  // 送信ごとに「どのトークンで・いくらを」送ったかを記録する
  let sent: { token: string; amount: number }[];

  beforeEach(() => {
    rows.clear();
    storage.clear();
    sent = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: any) => {
      sent.push({ token: init.headers.Authorization, amount: JSON.parse(init.body).amount });
      return { ok: true, json: async () => ({ success: true }) };
    }));
  });

  it('別ユーザーのログは表示も送信もせず、本人の再ログイン後に送信する', async () => {
    login(1);
    await pendingSyncService.addPendingLog('kakeibo', expense(100));
    logout();
    login(2);
    await pendingSyncService.addPendingLog('kakeibo', expense(200));

    expect(await pendingSyncService.getPendingLogs()).toHaveLength(1);
    expect((await pendingSyncService.syncAllLogs()).syncedCount).toBe(1);
    expect(sent).toEqual([{ token: `Bearer ${tokenFor(2)}`, amount: 200 }]);

    login(1);
    await pendingSyncService.syncAllLogs();
    expect(sent[1]).toEqual({ token: `Bearer ${tokenFor(1)}`, amount: 100 });
    expect(rows.size).toBe(0);
  });

  it('消去は自分のログだけを対象にする', async () => {
    login(1);
    await pendingSyncService.addPendingLog('kakeibo', expense(100));
    login(2);
    await pendingSyncService.addPendingLog('kakeibo', expense(200));
    await pendingSyncService.clearPendingLogs();

    expect([...rows.values()].map(row => row.ownerId)).toEqual([1]);
  });

  it('同期中にユーザーが切り替わったら残りを送信しない', async () => {
    login(1);
    await pendingSyncService.addPendingLog('kakeibo', expense(100));
    await pendingSyncService.addPendingLog('kakeibo', expense(101));
    vi.stubGlobal('fetch', vi.fn(async () => {
      login(2);
      return { ok: true, json: async () => ({ success: true }) };
    }));

    const result = await pendingSyncService.syncAllLogs();
    expect(result.success).toBe(false);
    expect(result.syncedCount).toBe(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(rows.size).toBe(1);
  });

  it('所有者不明の旧ログは自動送信せず、引き継ぎ後に送信する', async () => {
    rows.set('old', { id: 'old', type: 'kakeibo', payload: expense(300), timestamp: '' });
    login(1);

    await pendingSyncService.syncAllLogs();
    expect(sent).toHaveLength(0);
    expect(await pendingSyncService.getUnownedLogs()).toHaveLength(1);

    await pendingSyncService.claimUnownedLogs();
    await pendingSyncService.syncAllLogs();
    expect(sent).toEqual([{ token: `Bearer ${tokenFor(1)}`, amount: 300 }]);
  });
});
