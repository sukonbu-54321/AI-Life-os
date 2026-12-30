import { postLifeStatusData } from './health_post';
import { postVisionData } from './vision_post';
import { postStudyPDCAData } from './SelfUpdate_post';
import { thoughtService } from './thought_service';
import { kakeiboService } from './kakeibo_service';

export interface PendingLog {
  id: string;
  type: 'health' | 'vision' | 'self_investment' | 'insight' | 'kakeibo' | 'finance';
  payload: unknown;
  timestamp: string;
  // 記録したユーザーのID。未設定は所有者不明（この項目の導入前のログ、または未ログイン時の記録）
  ownerId?: number;
}

const DB_NAME = 'MyLifeOS_OfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'pending_logs';

let isSyncing = false;
let retryCount = 0;
let retryTimeoutId: NodeJS.Timeout | null = null;

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

// ゲストの表示名は全員 "Guest" で区別できないため、ユーザー名ではなくトークン内の user_id を使う。
// ここでの読み取りは端末内の仕分け専用で、権限の検証はサーバー側が行う。
function getCurrentUserId(): number | undefined {
  try {
    const token = localStorage.getItem('my_life_os_token');
    if (!token) return undefined;
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.user_id === 'number' ? payload.user_id : undefined;
  } catch {
    return undefined;
  }
}

function getDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error('IndexedDB is only available in the browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const pendingSyncService = {
  // ログイン中のユーザーが記録したログだけを返す
  async getPendingLogs(): Promise<PendingLog[]> {
    const userId = getCurrentUserId();
    if (userId === undefined) return [];
    return (await this.getAllLogs()).filter(log => log.ownerId === userId);
  },

  // 所有者不明のログ。別人の記録の可能性があるため自動同期せず、本人の確認を経て引き継ぐ
  async getUnownedLogs(): Promise<PendingLog[]> {
    return (await this.getAllLogs()).filter(log => log.ownerId === undefined);
  },

  async claimUnownedLogs(): Promise<void> {
    const userId = getCurrentUserId();
    if (userId === undefined) return;
    await this.updateLogs(await this.getUnownedLogs(), (store, log) => store.put({ ...log, ownerId: userId }));
  },

  async discardUnownedLogs(): Promise<void> {
    await this.updateLogs(await this.getUnownedLogs(), (store, log) => store.delete(log.id));
  },

  async updateLogs(logs: PendingLog[], apply: (store: IDBObjectStore, log: PendingLog) => void): Promise<void> {
    if (logs.length === 0) return;
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      logs.forEach(log => apply(store, log));

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    window.dispatchEvent(new Event('pending-logs-updated'));
  },

  async getAllLogs(): Promise<PendingLog[]> {
    if (!isBrowser()) return [];
    try {
      const db = await getDB();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();
        
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    } catch (e) {
      console.error('Failed to load pending logs from IndexedDB', e);
      return [];
    }
  },

  async addPendingLog(type: PendingLog['type'], payload: unknown): Promise<void> {
    if (!isBrowser()) return;
    const ownerId = getCurrentUserId();
    try {
      const db = await getDB();
      const newLog: PendingLog = {
        id: Math.random().toString(36).substring(2, 11),
        type,
        payload,
        timestamp: new Date().toISOString(),
        ...(ownerId !== undefined && { ownerId }),
      };
      
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.put(newLog);
        
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });

      window.dispatchEvent(new Event('pending-logs-updated'));
    } catch (e) {
      console.error('Failed to add pending log to IndexedDB', e);
    }
  },

  async removePendingLog(id: string): Promise<void> {
    if (!isBrowser()) return;
    try {
      const db = await getDB();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        store.delete(id);
        
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });

      window.dispatchEvent(new Event('pending-logs-updated'));
    } catch (e) {
      console.error('Failed to remove pending log from IndexedDB', e);
    }
  },

  async clearPendingLogs(): Promise<void> {
    if (!isBrowser()) return;
    try {
      // 他ユーザーの未送信ログを巻き込まないよう、自分のログだけを消す
      await this.updateLogs(await this.getPendingLogs(), (store, log) => store.delete(log.id));

      // リトライトラックのリセット
      retryCount = 0;
      if (retryTimeoutId) {
        clearTimeout(retryTimeoutId);
        retryTimeoutId = null;
      }
    } catch (e) {
      console.error('Failed to clear pending logs from IndexedDB', e);
    }
  },

  async syncAllLogs(): Promise<{ success: boolean; syncedCount: number; errors: { type: string; error: string }[] }> {
    const logs = await this.getPendingLogs();
    if (logs.length === 0) {
      return { success: true, syncedCount: 0, errors: [] };
    }

    const errors: { type: string; error: string }[] = [];
    let syncedCount = 0;

    for (const log of logs) {
      // 同期の途中でログアウト・ユーザー切替があれば、残りは送らず本人の次回ログインまで残す
      if (getCurrentUserId() !== log.ownerId) {
        errors.push({ type: log.type, error: 'ログインユーザーが変わったため同期を中断しました' });
        break;
      }
      try {
        if (!navigator.onLine) {
          throw new Error('Network offline');
        }

        switch (log.type) {
          case 'health':
            await postLifeStatusData(log.payload as Parameters<typeof postLifeStatusData>[0]);
            break;
          case 'vision':
            await postVisionData(log.payload as Parameters<typeof postVisionData>[0]);
            break;
          case 'self_investment':
            await postStudyPDCAData(log.payload as Parameters<typeof postStudyPDCAData>[0]);
            break;
          case 'insight':
            await thoughtService.saveThoughtDocument(log.payload as Parameters<typeof thoughtService.saveThoughtDocument>[0]);
            break;
          case 'kakeibo':
            await kakeiboService.postTransaction(log.payload as Parameters<typeof kakeiboService.postTransaction>[0]);
            break;
          case 'finance':
            await kakeiboService.postFinanceLog(log.payload as Parameters<typeof kakeiboService.postFinanceLog>[0]);
            break;
          default:
            throw new Error(`Unknown log type: ${log.type}`);
        }
        
        await this.removePendingLog(log.id);
        syncedCount++;
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`Sync failed for log type ${log.type}:`, err);
        errors.push({ type: log.type, error: errorMessage });
        
        if (errorMessage.includes('429') || errorMessage.includes('offline') || errorMessage.includes('Network') || errorMessage.includes('Failed to fetch')) {
          console.warn('Rate limit or connection error detected. Stopping current sync loop.');
          break; 
        }
      }
    }

    if (isBrowser()) {
      window.dispatchEvent(new Event('pending-logs-updated'));
    }

    return {
      success: errors.length === 0,
      syncedCount,
      errors
    };
  },

  // 非機能要件: 指数バックオフ自動再同期のトリガー
  async triggerAutoSync() {
    if (isSyncing) return;
    
    const logs = await this.getPendingLogs();
    if (logs.length === 0) {
      retryCount = 0;
      return;
    }

    isSyncing = true;
    console.log('[Sync] Starting auto-sync attempt...');
    
    try {
      const result = await this.syncAllLogs();
      if (result.success) {
        console.log('[Sync] Auto-sync completely successful!');
        retryCount = 0;
        if (retryTimeoutId) {
          clearTimeout(retryTimeoutId);
          retryTimeoutId = null;
        }
      } else {
        const hasNetworkOrRateLimitError = result.errors.some(e => 
          e.error.includes('429') || e.error.includes('offline') || e.error.includes('Network') || e.error.includes('Failed to fetch')
        );
        
        if (hasNetworkOrRateLimitError) {
          this.scheduleBackoffRetry();
        }
      }
    } catch (e) {
      console.error('[Sync] Unexpected auto-sync error:', e);
      this.scheduleBackoffRetry();
    } finally {
      isSyncing = false;
    }
  },

  // 指数バックオフスケジューリング: 2^retryCount * 5秒 (最大60秒)
  scheduleBackoffRetry() {
    if (retryTimeoutId) {
      clearTimeout(retryTimeoutId);
    }
    
    const delaySec = Math.min(Math.pow(2, retryCount) * 5, 60);
    console.warn(`[Sync] Sync interrupted. Scheduling retry in ${delaySec} seconds (Attempt ${retryCount + 1})...`);
    
    retryTimeoutId = setTimeout(() => {
      retryCount++;
      this.triggerAutoSync();
    }, delaySec * 1000);
  }
};

// ネットワーク復旧時 (オンライン検出時) に自動同期を再開するイベントリスナー
if (isBrowser()) {
  window.addEventListener('online', () => {
    console.log('[Sync] Network online event detected. Initiating immediate synchronization...');
    pendingSyncService.triggerAutoSync();
  });
}
