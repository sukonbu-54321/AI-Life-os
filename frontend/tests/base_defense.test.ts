import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getBaseDefense, saveBaseDefense, clearBaseDefense } from '../services/base_defense';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); },
});

const login = (userId: number) => storage.set(
  'my_life_os_token',
  ['h', Buffer.from(JSON.stringify({ user_id: userId })).toString('base64url'), 's'].join('.'),
);

describe('生活防衛資金のユーザー分離', () => {
  beforeEach(() => storage.clear());

  it('別ユーザーには見えず、本人が再ログインすると復元される', () => {
    login(1);
    saveBaseDefense(500000);
    storage.delete('my_life_os_token');
    expect(getBaseDefense()).toBeNull();

    login(2);
    expect(getBaseDefense()).toBeNull();
    saveBaseDefense(0);
    expect(getBaseDefense()).toBe(0);
    clearBaseDefense();

    login(1);
    expect(getBaseDefense()).toBe(500000);
  });

  it('所有者不明の旧キーの値は使わない', () => {
    storage.set('my_life_os_base_defense', '500000');
    login(2);
    expect(getBaseDefense()).toBeNull();
  });
});
