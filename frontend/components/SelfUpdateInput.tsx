'use client';

import { useState, useEffect, useRef } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';

interface SelfUpdateInputProps {
  brainBuff?: boolean;
  onResult?: () => void;
}

export default function SelfUpdateInput({ brainBuff = false, onResult }: SelfUpdateInputProps) {
  // PDCA States
  const [planTask, setPlanTask] = useState<string>('');
  const [pomodoroCount, setPomodoroCount] = useState<number>(0);
  const [learnedCheck, setLearnedCheck] = useState<string>('');
  const [nextAction, setNextAction] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Pomodoro Timer States
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [timerActive, setTimerActive] = useState<boolean>(false);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');

  // Forced Popup States
  const [isPopupOpen, setIsPopupOpen] = useState<boolean>(false);
  const [popupInput, setPopupInput] = useState<string>('');
  const [xpAnimation, setXpAnimation] = useState<string | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Beep sound generator using Web Audio API
  const playBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
      gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.warn("AudioContext failed", e);
    }
  };

  // Timer Tick
  useEffect(() => {
    if (timerActive && timeLeft > 0) {
      timerRef.current = setTimeout(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && timerActive) {
      setTimerActive(false);
      playBeep();
      if (mode === 'focus') {
        // Trigger forced popup for learned items
        setIsPopupOpen(true);
      } else {
        alert("休憩終了！さあ、次のポモドーロセッションを開始しよう！");
        setMode('focus');
        setTimeLeft(25 * 60);
      }
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [timerActive, timeLeft, mode]);

  const handleStartPause = () => {
    setTimerActive(!timerActive);
  };

  const handleReset = () => {
    setTimerActive(false);
    setTimeLeft(mode === 'focus' ? 25 * 60 : 5 * 60);
  };

  const handleModeSwitch = (newMode: 'focus' | 'break') => {
    setTimerActive(false);
    setMode(newMode);
    setTimeLeft(newMode === 'focus' ? 25 * 60 : 5 * 60);
  };

  // Forced popup submission
  const handlePopupSubmit = () => {
    if (!popupInput.trim()) {
      alert("学んだことを入力してください！アウトプットが最大の自己投資です。");
      return;
    }

    setPomodoroCount(prev => prev + 1);
    
    // Append to learned_check
    const timestamp = new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
    const appendText = `[${timestamp}]: ${popupInput.trim()}\n`;
    setLearnedCheck(prev => prev + appendText);

    // XP Animation Trigger
    const xpValue = brainBuff ? 150 : 100;
    const animationText = `XP +${xpValue} ${brainBuff ? '(1.5x 脳バフ発動中! 🔥)' : ''}`;
    setXpAnimation(animationText);
    setTimeout(() => setXpAnimation(null), 3000);

    setPopupInput('');
    setIsPopupOpen(false);

    // Automatically toggle to break
    setMode('break');
    setTimeLeft(5 * 60);
  };

  // Submit PDCA to pending logs
  const handleSubmitPDCA = () => {
    if (!planTask.trim()) {
      alert("今日の課題（Plan）を入力してください！");
      return;
    }

    const payload = {
      user_id: "1",
      date: new Date().toISOString().split('T')[0],
      plan_task: planTask.trim(),
      pomodoro_count: pomodoroCount,
      learned_check: learnedCheck.trim() || null,
      next_action: nextAction.trim() || null,
      is_success: isSuccess
    };

    pendingSyncService.addPendingLog('self_investment', payload);
    alert("自己投資PDCAを一時保存しました。\n同期時にDBに保存されます。");
    
    if (onResult) {
      onResult();
    }
  };

  // Format Time (mm:ss)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="p-4 sm:p-5 border-2 border-purple-500/30 bg-black/25 rounded-2xl shadow-xl w-full h-full min-h-[340px] flex flex-col justify-between relative">
      <h2 className="text-sm sm:text-base font-black text-purple-400 tracking-tighter flex items-center shrink-0 mb-2">
        <span className="mr-1.5">⚡</span> SELF-INVESTMENT PDCA
      </h2>

      {/* ポモドーロXP獲得エフェクトアニメーション */}
      {xpAnimation && (
        <div className="absolute top-12 left-1/2 transform -translate-x-1/2 bg-yellow-500 text-black px-4 py-1.5 rounded-full font-black text-xs shadow-lg z-30 animate-bounce">
          ✨ {xpAnimation} ✨
        </div>
      )}

      {/* スクロール可能なフォームエリア */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-gray-800 mb-3 text-xs">
        
        {/* ポモドーロタイマー部 */}
        <div className="bg-purple-950/20 border border-purple-900/40 p-3 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold opacity-50 block">FOCUS TIMER</span>
            <span className="text-2xl font-black font-mono tracking-widest text-purple-300">
              {formatTime(timeLeft)}
            </span>
            <div className="flex gap-2 mt-1">
              <button 
                onClick={() => handleModeSwitch('focus')}
                className={`px-2 py-0.5 rounded text-[9px] font-bold ${mode === 'focus' ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400'}`}
              >
                集中
              </button>
              <button 
                onClick={() => handleModeSwitch('break')}
                className={`px-2 py-0.5 rounded text-[9px] font-bold ${mode === 'break' ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400'}`}
              >
                休憩
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={handleStartPause}
              className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-3 py-2 rounded-lg"
            >
              {timerActive ? "一時停止" : "開始"}
            </button>
            <button 
              onClick={handleReset}
              className="bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-400 px-3 py-2 rounded-lg"
            >
              リセット
            </button>
          </div>
        </div>

        {/* PDCA入力フォーム */}
        <div>
          <label className="text-[10px] font-bold opacity-70 uppercase tracking-widest block mb-1">Plan: 今日の課題</label>
          <input
            type="text"
            value={planTask}
            onChange={(e) => setPlanTask(e.target.value)}
            placeholder="例: paiza Bランク問題集完了"
            className="w-full bg-black/45 border border-purple-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="text-[10px] font-bold opacity-70 uppercase tracking-widest block mb-1">Check: 学んだこと</label>
            <textarea
              value={learnedCheck}
              onChange={(e) => setLearnedCheck(e.target.value)}
              placeholder="ポモドーロ完了時に自動追記されます"
              className="w-full bg-black/45 border border-purple-900/60 rounded-lg p-2.5 text-base sm:text-[11px] text-white h-16 resize-none focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all font-mono placeholder-gray-500"
            />
          </div>
          <div className="col-span-1">
            <label className="text-[10px] font-bold opacity-70 uppercase tracking-widest block mb-1">Pomodoros</label>
            <input
              type="number"
              value={pomodoroCount}
              onChange={(e) => setPomodoroCount(Number(e.target.value))}
              className="w-full bg-black/45 border border-purple-900/60 rounded-lg py-2.5 px-2 text-white focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all text-center font-bold text-base sm:text-sm"
              min="0"
            />
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold opacity-70 uppercase tracking-widest block mb-1">Action: 次の改善行動</label>
          <input
            type="text"
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder="例: アルゴリズム設計に時間割く"
            className="w-full bg-black/45 border border-purple-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
          />
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            id="successCheckbox"
            checked={isSuccess}
            onChange={(e) => setIsSuccess(e.target.checked)}
            className="w-4 h-4 rounded bg-gray-900 border-gray-700 text-purple-500 focus:ring-purple-500 focus:ring-opacity-25"
          />
          <label htmlFor="successCheckbox" className="ml-2 text-gray-300 font-bold select-none cursor-pointer text-xs">
            本日の課題をすべて達成した
          </label>
        </div>
      </div>

      <button
        onClick={handleSubmitPDCA}
        className="w-full min-h-[44px] bg-purple-600 hover:bg-purple-500 text-white font-black py-2.5 rounded-xl transition-all flex-shrink-0 text-sm shadow-md active:scale-95"
      >
        PDCAログを一時保存
      </button>

      {/* ポモドーロ完了時の強制アウトプットポップアップ */}
      {isPopupOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#14161d] border-2 border-purple-500/40 rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-scaleIn">
            <h3 className="text-sm font-bold uppercase tracking-widest text-purple-400 mb-2 flex items-center gap-1.5">
              <span>🦊</span> AI参謀「作戦セッション完了！」
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              すこんぶさん、25分間の集中、お見事です。脳の最適化状態を維持するため、**このセッションで学んだこと・気づいたこと**をアウトプットしてください。
            </p>
            
            <textarea
              value={popupInput}
              onChange={(e) => setPopupInput(e.target.value)}
              placeholder="例: Next.jsの非同期レンダリング警告の修正方法、 CanvasのJPEG圧縮処理など..."
              className="w-full bg-gray-900 border border-gray-800 rounded-lg p-3 text-white text-xs outline-none focus:border-purple-500/50 h-24 resize-none mb-4"
            />

            <button
              onClick={handlePopupSubmit}
              className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-2 rounded-lg text-xs tracking-wider uppercase transition"
            >
              学んだことを確定して休憩へ ➔
            </button>
          </div>
        </div>
      )}
    </div>
  );
}