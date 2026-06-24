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
}

const STORAGE_KEY = 'my_life_os_pending_logs';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export const pendingSyncService = {
  getPendingLogs(): PendingLog[] {
    if (!isBrowser()) return [];
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to load pending logs from localStorage', e);
      return [];
    }
  },

  savePendingLogs(logs: PendingLog[]): void {
    if (!isBrowser()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch (e) {
      console.error('Failed to save pending logs to localStorage', e);
    }
  },

  addPendingLog(type: PendingLog['type'], payload: unknown): void {
    const logs = this.getPendingLogs();
    const newLog: PendingLog = {
      id: Math.random().toString(36).substring(2, 11),
      type,
      payload,
      timestamp: new Date().toISOString(),
    };
    logs.push(newLog);
    this.savePendingLogs(logs);
    if (isBrowser()) {
      window.dispatchEvent(new Event('pending-logs-updated'));
    }
  },

  removePendingLog(id: string): void {
    let logs = this.getPendingLogs();
    logs = logs.filter(log => log.id !== id);
    this.savePendingLogs(logs);
    if (isBrowser()) {
      window.dispatchEvent(new Event('pending-logs-updated'));
    }
  },

  clearPendingLogs(): void {
    if (!isBrowser()) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event('pending-logs-updated'));
    } catch (e) {
      console.error('Failed to clear pending logs', e);
    }
  },

  async syncAllLogs(): Promise<{ success: boolean; syncedCount: number; errors: { type: string; error: string }[] }> {
    const logs = this.getPendingLogs();
    if (logs.length === 0) {
      return { success: true, syncedCount: 0, errors: [] };
    }

    const errors: { type: string; error: string }[] = [];
    let syncedCount = 0;
    const remainingLogs: PendingLog[] = [];

    for (const log of logs) {
      try {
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
        syncedCount++;
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`Sync failed for log type ${log.type}:`, err);
        errors.push({ type: log.type, error: errorMessage });
        remainingLogs.push(log);
      }
    }

    this.savePendingLogs(remainingLogs);
    if (isBrowser()) {
      window.dispatchEvent(new Event('pending-logs-updated'));
    }

    return {
      success: errors.length === 0,
      syncedCount,
      errors
    };
  }
};

