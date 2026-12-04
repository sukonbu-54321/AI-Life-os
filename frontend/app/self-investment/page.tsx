'use client';

import { useState, useEffect } from 'react';
import {
  postSelfUpdateData,
  postStudyPDCAData,
  fetchPdcaHistory,
  fetchXpStatus
} from '../../services/SelfUpdate_post';
import SpokeNav, { useLifeOsTheme } from '@/components/SpokeNav';

export default function SelfInvestmentPage() {
  const [theme, setTheme] = useLifeOsTheme();
  const isLaferrari = theme === 'laferrari';
  const [xp, setXp] = useState(0);
  const [totalMinutes, setTotalMinutes] = useState(0);

  const [pdcaHistoryList, setPdcaHistoryList] = useState<any[]>([]);
  
  // ポモドーロタイマー用
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerIntervalId, setTimerIntervalId] = useState<any>(null);
  
  // ポモドーロ完了後の記録フォーム用モーダル/ステート
  const [showPopup, setShowPopup] = useState(false);
  const [activityName, setActivityName] = useState('');
  const [category, setCategory] = useState('学習');
  
  // PDCAフォーム用
  const [planTask, setPlanTask] = useState('');
  const [learnedCheck, setLearnedCheck] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [pomodoroCount, setPomodoroCount] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const xpData = await fetchXpStatus();
      if (xpData.success) {
        setXp(xpData.total_xp);
        setTotalMinutes(xpData.total_minutes);
      }



      const pdcaHist = await fetchPdcaHistory();
      if (pdcaHist.success) {
        setPdcaHistoryList(pdcaHist.data);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // ポモドーロタイマーのロジック
  useEffect(() => {
    if (isTimerRunning) {
      const id = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(id);
            setIsTimerRunning(false);
            // 音を出すかポップアップを表示
            setShowPopup(true);
            return 25 * 60;
          }
          return prev - 1;
        });
      }, 1000);
      setTimerIntervalId(id);
      return () => clearInterval(id);
    }
  }, [isTimerRunning]);

  function toggleTimer() {
    setIsTimerRunning(!isTimerRunning);
  }

  function resetTimer() {
    setIsTimerRunning(false);
    if (timerIntervalId) clearInterval(timerIntervalId);
    setTimeLeft(25 * 60);
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // タイマー完了後の自己投資保存
  async function handleSaveCompletedInvestment() {
    if (!activityName.trim()) return;
    setLoading(true);
    try {
      await postSelfUpdateData({
        activity_name: activityName,
        duration_minutes: 25, // 1ポモドーロ = 25分
        category
      });
      setShowPopup(false);
      setActivityName('');
      setMsg({ type: 'success', text: '1ポモドーロ(25分)の学習を保存しました！' });
      loadData();
    } catch {
      setMsg({ type: 'error', text: '学習ログの保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // PDCAの新規登録（Upsert）
  async function handleSavePDCA(e: React.FormEvent) {
    e.preventDefault();
    if (!planTask.trim()) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      await postStudyPDCAData({
        date: todayStr,
        plan_task: planTask,
        pomodoro_count: pomodoroCount,
        learned_check: learnedCheck,
        next_action: nextAction,
        is_success: isSuccess
      });
      setMsg({ type: 'success', text: '本日のPDCAログを同期保存しました。' });
      setPlanTask('');
      setLearnedCheck('');
      setNextAction('');
      setPomodoroCount(1);
      setIsSuccess(false);
      loadData();
    } catch {
      setMsg({ type: 'error', text: 'PDCAの保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      suppressHydrationWarning
      data-theme={theme}
      className={`min-h-screen flex flex-col text-[#f1f5f9] ${
        isLaferrari
          ? 'bg-[#12141a] font-laferrari hud-grid-bg-red hud-scanlines'
          : 'bg-[#141926] font-universal hud-grid-bg hud-scanlines'
      }`}
    >
      <SpokeNav theme={theme} onThemeChange={setTheme} />

      <div className="flex-1 p-4 sm:p-6 relative z-10">
        <header className="max-w-6xl mx-auto flex items-center justify-between mb-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className={`px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${isLaferrari ? 'bg-red-500/15 border-red-400/40 text-amber-300' : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'}`}>04</span>
            <span className="text-2xl">📚</span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f1f5f9]">
                Study Quest
              </h1>
              <p className="text-xs text-[#9ca3af]">自己超越のPDCAサイクルとXPトラッカー</p>
            </div>
          </div>
        </header>

        {msg.text && (
          <div className={`max-w-6xl mx-auto mb-6 p-4 hud-chamfer-sm text-sm font-semibold border ${
            msg.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/50 border-red-500/40 text-red-300'
          }`}>
            {msg.text}
          </div>
        )}

        <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* 左側：ポモドーロタイマー & XPトラッカー */}
          <div className="lg:col-span-5 flex flex-col gap-6">

            {/* XPステータスカード */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl"></div>
              <h2 className="text-sm font-extrabold text-[#9ca3af] uppercase tracking-widest mb-3">Self-Investment XP Tracker</h2>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black text-cyan-400">
                  {(xp * 100).toFixed(3)}%
                </span>
                <span className="text-xs text-[#9ca3af] font-mono">Booster XP</span>
              </div>
              <p className="text-xs text-[#9ca3af] mt-2">
                累計学習時間: <span className="text-[#f1f5f9] font-bold">{totalMinutes}分</span>
              </p>
              {/* XPゲージ */}
              <div className="w-full bg-[var(--hud-input)] h-2.5 rounded-full mt-4 overflow-hidden border border-white/10">
                <div
                  className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, xp * 1000)}%` }}
                ></div>
              </div>
            </div>

            {/* フル画面ポモドーロタイマー */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-8 shadow-2xl flex flex-col items-center justify-center">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-6 flex items-center gap-2">
                ⏱️ 25分集中タイマー (ポモドーロ)
              </h2>

              {/* 円形のインジケーター */}
              <div className={`relative w-48 h-48 flex items-center justify-center border-4 rounded-full mb-6 bg-[var(--hud-input)] ${isTimerRunning ? 'border-amber-400/70 shadow-[0_0_24px_rgba(245,158,11,0.25)]' : 'border-cyan-500/35'}`}>
                <div className="absolute inset-2 border border-white/10 rounded-full"></div>
                <span className="text-4xl font-black font-mono tracking-tight text-[#f1f5f9] select-none">
                  {formatTime(timeLeft)}
                </span>
              </div>

              <div className="flex gap-4 w-full">
                <button
                  onClick={toggleTimer}
                  className={`flex-1 py-3 hud-chamfer-sm font-bold transition-all shadow-lg text-sm cursor-pointer ${
                    isTimerRunning
                      ? 'bg-amber-500 hover:bg-amber-400 text-[#0d0f14]'
                      : 'bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9]'
                  }`}
                >
                  {isTimerRunning ? '一時停止' : '集中開始'}
                </button>
                <button
                  onClick={resetTimer}
                  className="px-6 py-3 bg-[var(--hud-input)] hover:bg-white/10 text-[#cbd5e1] border border-white/15 hud-chamfer-sm font-semibold text-sm transition-all cursor-pointer"
                >
                  リセット
                </button>
              </div>
            </div>

          </div>

          {/* 右側：PDCA記録フォーム ＆ 履歴 */}
          <div className="lg:col-span-7 flex flex-col gap-6">

            {/* PDCA入力フォーム */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                ✏️ 本日の日次PDCAログ作成
              </h2>
              <form onSubmit={handleSavePDCA} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">今日のアクションタスク（P）</label>
                  <input
                    type="text"
                    value={planTask}
                    onChange={(e) => setPlanTask(e.target.value)}
                    placeholder="例: 勉強、スキルアップ"
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">ポモドーロ数 (25分×)</label>
                    <input
                      type="number"
                      value={pomodoroCount}
                      onChange={(e) => setPomodoroCount(Number(e.target.value))}
                      min={1}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 cursor-pointer pb-3 select-none">
                      <input
                        type="checkbox"
                        checked={isSuccess}
                        onChange={(e) => setIsSuccess(e.target.checked)}
                        className="rounded border-white/20 bg-[var(--hud-input)] text-emerald-500 focus:ring-emerald-500 h-4 w-4"
                      />
                      <span className="text-sm font-semibold text-[#cbd5e1]">今日のノルマ達成！</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">学んだこと・チェック（C）</label>
                  <textarea
                    value={learnedCheck}
                    onChange={(e) => setLearnedCheck(e.target.value)}
                    placeholder="例: 学んだこと・気づいたことをメモ"
                    className="w-full h-20 bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-3 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400 resize-none"
                  ></textarea>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">次回アクション（A）</label>
                  <input
                    type="text"
                    value={nextAction}
                    onChange={(e) => setNextAction(e.target.value)}
                    placeholder="例: 基礎の復習、演習時間の確保"
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm cursor-pointer"
                >
                  {loading ? '保存中...' : 'PDCAログ確定保存'}
                </button>
              </form>
            </div>

            {/* PDCA履歴リスト */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">PDCA サイクル履歴</h2>
              <div className="max-h-64 overflow-y-auto space-y-4 scrollbar-thin">
                {pdcaHistoryList.length === 0 ? (
                  <p className="text-xs text-[#9ca3af]">PDCA履歴はまだありません。</p>
                ) : (
                  pdcaHistoryList.map((pdca) => (
                    <div key={pdca.id} className="p-4 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs text-[#9ca3af] font-mono">{pdca.date}</span>
                        <span className={`px-2.5 py-0.5 hud-chamfer-sm text-[10px] font-bold ${
                          pdca.is_success
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                            : 'bg-red-500/20 text-red-300 border border-red-500/35'
                        }`}>
                          {pdca.is_success ? 'SUCCESS' : 'INCOMPLETE'}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold text-[#f1f5f9] mb-1"><span className="text-cyan-400 mr-1.5">P:</span>{pdca.plan_task}</p>
                      {pdca.learned_check && <p className="text-xs text-[#cbd5e1] mb-1"><span className="text-amber-400 mr-1.5">C:</span>{pdca.learned_check}</p>}
                      {pdca.next_action && <p className="text-xs text-[#9ca3af]"><span className="text-emerald-400 mr-1.5">A:</span>{pdca.next_action}</p>}
                      <div className="mt-2 text-[10px] text-[#9ca3af] font-mono">集中回数: {pdca.pomodoro_count} ポモドーロ</div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </main>
      </div>

      {/* ポモドーロタイマー完了時のポップアップモーダル */}
      {showPopup && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-[var(--hud-panel-solid)] border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 w-full max-w-md shadow-2xl relative">
            <h3 className="text-lg font-black text-[#f1f5f9] mb-2 flex items-center gap-2">
              🎉 集中タイム終了！
            </h3>
            <p className="text-xs text-[#9ca3af] mb-4">
              25分間のポモドーロが完了しました。学習内容をログに追加しましょう！
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-[#9ca3af] mb-1">学習・活動内容</label>
                <input
                  type="text"
                  value={activityName}
                  onChange={(e) => setActivityName(e.target.value)}
                  placeholder="例: 学習、開発、読書など"
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#9ca3af] mb-1">カテゴリー</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] focus:outline-none focus:border-cyan-400"
                >
                  <option value="学習" className="bg-[#0f131d]">学習</option>
                  <option value="開発" className="bg-[#0f131d]">開発</option>
                  <option value="その他" className="bg-[#0f131d]">その他</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleSaveCompletedInvestment}
                disabled={loading || !activityName.trim()}
                className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] hud-chamfer-sm text-sm font-bold shadow-lg transition-all cursor-pointer"
              >
                保存する
              </button>
              <button
                onClick={() => setShowPopup(false)}
                className="px-4 py-2.5 bg-[var(--hud-input)] hover:bg-white/10 text-[#cbd5e1] border border-white/15 hud-chamfer-sm text-xs font-semibold transition-all cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
