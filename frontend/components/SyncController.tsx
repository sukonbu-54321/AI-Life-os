'use client';

import { useState, useEffect } from 'react';
import { pendingSyncService, PendingLog } from '../services/pending_sync_service';

interface SyncControllerProps {
  onSyncComplete?: () => void;
}

export default function SyncController({ onSyncComplete }: SyncControllerProps) {
  const [pendingLogs, setPendingLogs] = useState<PendingLog[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      if (active) {
        const logs = await pendingSyncService.getPendingLogs();
        setPendingLogs(logs);
      }
    };

    // Defer loading to avoid calling setState synchronously within the effect body
    const timer = setTimeout(loadData, 0);

    window.addEventListener('pending-logs-updated', loadData);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('pending-logs-updated', loadData);
    };
  }, []);

  const handleSync = async () => {
    if (pendingLogs.length === 0 || syncing) return;

    setSyncing(true);
    setStatusMessage('PostgreSQLに同期中...');

    try {
      const result = await pendingSyncService.syncAllLogs();
      if (result.success) {
        setStatusMessage(`同期完了: ${result.syncedCount}件のログをPostgreSQLに保存しました。`);
        alert(`データベース同期成功: ${result.syncedCount}件のレコードをコミットしました。`);
        if (onSyncComplete) {
          onSyncComplete();
        }
      } else {
        const errorDetails = result.errors.map(e => `[${e.type}]: ${e.error}`).join('\n');
        setStatusMessage(`一部同期失敗: ${result.syncedCount}件成功、${result.errors.length}件エラー。`);
        alert(`同期エラーが発生しました:\n${errorDetails}`);
      }
    } catch (e) {
      console.error(e);
      setStatusMessage('通信エラーにより同期に失敗しました。');
      alert('同期エラー: バックエンドとの接続を確認してください。');
    } finally {
      setSyncing(false);
      const logs = await pendingSyncService.getPendingLogs();
      setPendingLogs(logs);
    }
  };

  const handleClear = async () => {
    if (pendingLogs.length === 0) return;
    if (confirm('ローカルに一時保存されているすべての未送信ログを消去しますか？（元に戻せません）')) {
      await pendingSyncService.clearPendingLogs();
      setStatusMessage('未送信ログを消去しました。');
    }
  };

  const getCountByType = (type: PendingLog['type']) => {
    return pendingLogs.filter(log => log.type === type).length;
  };

  const totalCount = pendingLogs.length;

  return (
    <div className="w-full max-w-4xl p-6 border-2 border-cyan-500 border-opacity-30 bg-black bg-opacity-30 backdrop-blur-md rounded-2xl shadow-2xl transition-all duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-lg font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500 uppercase flex items-center gap-2">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${totalCount > 0 ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}></span>
            ⚡ Database Sync Center (1日1回保存)
          </h2>
          <p className="text-[11px] text-gray-400 mt-1 font-mono">
            {totalCount > 0 
              ? `${totalCount} 件のデータがローカルに一時保存されています。本日の終わりにPostgreSQLに同期してください。`
              : 'すべてのデータはPostgreSQLと同期されています。'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {totalCount > 0 && (
            <button
              onClick={handleClear}
              disabled={syncing}
              className="px-3 py-2 text-xs font-bold border border-red-500/30 bg-red-950/20 hover:bg-red-950/60 text-red-400 rounded-xl transition-all"
            >
              キャッシュ消去
            </button>
          )}
          <button
            onClick={handleSync}
            disabled={totalCount === 0 || syncing}
            className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300 transform active:scale-95 flex items-center gap-2 ${
              totalCount > 0
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.4)] cursor-pointer'
                : 'bg-gray-800 border border-gray-700 text-gray-500 cursor-not-allowed'
            }`}
          >
            {syncing ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                同期中...
              </>
            ) : (
              '⚡ PostgreSQLに保存'
            )}
          </button>
        </div>
      </div>

      {/* 待機中のログ明細サマリー */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4">
        {[
          { type: 'health' as const, label: '健康状態', emoji: '🌱', color: 'border-emerald-500/20 text-emerald-400 bg-emerald-950/10' },
          { type: 'vision' as const, label: '目標設定', emoji: '🎯', color: 'border-rose-500/20 text-rose-400 bg-rose-950/10' },
          { type: 'self_investment' as const, label: '自己投資', emoji: '⚡', color: 'border-purple-500/20 text-purple-400 bg-purple-950/10' },
          { type: 'insight' as const, label: '気づき', emoji: '💡', color: 'border-amber-500/20 text-amber-400 bg-amber-950/10' },
          { type: 'kakeibo' as const, label: '家計簿', emoji: '💰', color: 'border-orange-500/20 text-orange-400 bg-orange-950/10' },
        ].map(item => {
          const count = item.type === 'kakeibo'
            ? getCountByType('kakeibo') + getCountByType('finance')
            : getCountByType(item.type);
          return (
            <div
              key={item.type}
              className={`p-3 border rounded-xl flex flex-col items-center justify-center font-mono ${item.color} ${
                count > 0 ? 'opacity-100 border-opacity-60 scale-[1.02]' : 'opacity-40'
              } transition-all duration-300`}
            >
              <span className="text-xl mb-1">{item.emoji}</span>
              <span className="text-[10px] font-bold block mb-1">{item.label}</span>
              <span className="text-sm font-black">{count} 件</span>
            </div>
          );
        })}
      </div>

      {statusMessage && (
        <div className="mt-3 text-[10px] text-center text-cyan-400 font-mono tracking-wider animate-pulse">
          {statusMessage}
        </div>
      )}
    </div>
  );
}
