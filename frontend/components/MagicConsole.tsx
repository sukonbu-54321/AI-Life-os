// frontend/components/MagicConsole.tsx
'use client';

import { useState } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';
import { evaluateRPNExpression } from '../utils/algorithms';

interface MagicConsoleProps {
  onParsed?: () => void;
}

function getAuthHeaders(includeJsonContentType = false): HeadersInit {
    const headers: Record<string, string> = {};
    if (includeJsonContentType) {
        headers["Content-Type"] = "application/json";
    }
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("my_life_os_token");
      if (token){
        headers["Authorization"] = `Bearer ${token}`;
      }       
    }
    return headers;
}

export default function MagicConsole({ onParsed }: MagicConsoleProps) {
  const [inputVal, setInputVal] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  // フロントエンド用Regexパースヘルパー
  const parseWithRegex = async (text: string): Promise<boolean> => {
    const lowerText = text.toLowerCase();
    
    // 1. 家計簿タグの検出（逆ポーランド記法 O(N) で数式入力例: 1200+500*2 にも対応）
    if (lowerText.includes('#kakeibo') || lowerText.includes('#家計簿')) {
      const exprMatch = text.match(/[\d()]+(?:\s*[+\-*/]\s*[\d()]+)+/);
      let amount: number | null = null;
      let matchedToken = '';

      if (exprMatch) {
        const evaluated = evaluateRPNExpression(exprMatch[0]);
        if (evaluated !== null && evaluated > 0) {
          amount = Math.round(evaluated);
          matchedToken = exprMatch[0];
        }
      }

      if (amount === null) {
        const amountMatch = text.match(/\d+/);
        if (!amountMatch) {
          setFeedback({ text: '⚠️ 金額（数値または数式）を入力してください。例: 1200+500 #kakeibo ランチ', isError: true });
          return true;
        }
        amount = Number(amountMatch[0]);
        matchedToken = amountMatch[0];
      }

      // カテゴリ選定
      let category = 'その他';
      const categories = ['食費', '交際費', '固定費', '投資', 'その他'];
      for (const cat of categories) {
        if (text.includes(cat)) {
          category = cat;
          break;
        }
      }
      // ショートカットマッピング
      if (lowerText.includes('ランチ') || lowerText.includes('食') || lowerText.includes('カフェ')) {
        category = '食費';
      }

      // 固定費フラグ
      const isFixedCost = lowerText.includes('#fixed') || lowerText.includes('#固定');

      // 残りの文字をメモにする
      const noteClean = text
        .replace(/#\S+/g, '') // ハッシュタグ削除
        .replace(matchedToken, '') // 金額・数式削除
        .replace(/\d+/g, '')  // 残りの数値削除
        .trim();
      const note = noteClean || `${category}支出`;

      const payload = {
        amount,
        category,
        note: note || null,
        isFixedCost
      };

      await pendingSyncService.addPendingLog('kakeibo', payload);
      setFeedback({ text: `✓ 家計簿に登録しました: ${amount}円 (${category} - ${note})`, isError: false });
      return true;
    }

    // 2. 健康ログタグの検出
    if (lowerText.includes('#health') || lowerText.includes('#健康')) {
      // 睡眠時間抽出 (例: 7.5h)
      const sleepMatch = text.match(/(\d+(?:\.\d+)?)h/i);
      const sleepHours = sleepMatch ? Number(sleepMatch[1]) : 7.0;

      // 水分量抽出 (例: 2.0L)
      const waterMatch = text.match(/(\d+(?:\.\d+)?)l/i);
      const waterIntake = waterMatch ? Number(waterMatch[1]) : 2.0;

      // 運動時間抽出 (例: 30m / 30分)
      const exerciseMatch = text.match(/(\d+)(?:m|分)/i);
      const exerciseMinutes = exerciseMatch ? Number(exerciseMatch[1]) : 0;

      // 食事判定
      let mealQuality: 'clean' | 'normal' | 'noise' = 'normal';
      if (lowerText.includes('クリーン') || lowerText.includes('clean') || lowerText.includes('😊')) {
        mealQuality = 'clean';
      } else if (lowerText.includes('ノイズ') || lowerText.includes('noise') || lowerText.includes('😨')) {
        mealQuality = 'noise';
      }

      const payload = {
        date: new Date().toISOString().split('T')[0],
        sleep_hours: sleepHours,
        water_intake: waterIntake,
        exercise_minutes: exerciseMinutes,
        meal_quality: mealQuality,
        daily_image: null
      };

      await pendingSyncService.addPendingLog('health', payload);
      setFeedback({ text: `✓ 健康ログに登録しました: 睡眠 ${sleepHours}h, 水分 ${waterIntake}L, 食事:${mealQuality}`, isError: false });
      return true;
    }

    // 3. 自己投資タグの検出
    if (lowerText.includes('#study') || lowerText.includes('#学習') || lowerText.includes('#pomodoro') || lowerText.includes('#ポモドーロ')) {
      // ポモドーロ数または活動時間を抽出
      const numMatch = text.match(/\d+/);
      const pomodoroCount = numMatch ? Number(numMatch[0]) : 1;

      const planTask = text
        .replace(/#\S+/g, '') // ハッシュタグ削除
        .replace(/\d+/g, '')  // 数値削除
        .trim() || "自己投資タスク";

      const payload = {
        date: new Date().toISOString().split('T')[0],
        plan_task: planTask,
        pomodoro_count: pomodoroCount,
        learned_check: "Magic Console Quick Log",
        next_action: null,
        is_success: true
      };

      await pendingSyncService.addPendingLog('self_investment', payload);
      setFeedback({ text: `✓ 自己投資PDCAに登録しました: ${planTask} (${pomodoroCount}ポモドーロ完了)`, isError: false });
      return true;
    }

    return false; // Regexにマッチしなかった場合はAIパースへ回す
  };

  const handleCommandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = inputVal.trim();
    if (!query) return;

    setFeedback(null);

    // Step 1: まずRegex高速パースを試みる
    const matched = await parseWithRegex(query);
    if (matched) {
      setInputVal('');
      if (onParsed) onParsed();
      return;
    }

    // Step 2: マッチしなかった場合、AIパースエンドポイントを叩く
    setLoading(true);
    try {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
      const response = await fetch(`${apiBaseUrl}/api/v1/command/parse`, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ query }),
      });

      if (!response.ok) {
        throw new Error('AIパースサーバーエラー');
      }

      const result = await response.json();
      if (result.success && result.logs && result.logs.length > 0) {
        let successMsg = "✓ AIパース成功: ";
        
        for (const log of result.logs as { type: 'health' | 'kakeibo' | 'self_investment'; payload: unknown }[]) {
          await pendingSyncService.addPendingLog(log.type, log.payload);
          if (log.type === 'kakeibo') {
            const p = log.payload as any;
            successMsg += `家計簿(${p.amount}円) `;
          } else if (log.type === 'health') {
            const p = log.payload as any;
            successMsg += `健康ログ(${p.sleep_hours}h) `;
          } else if (log.type === 'self_investment') {
            const p = log.payload as any;
            successMsg += `学習PDCA(${p.plan_task}) `;
          }
        }

        setFeedback({ text: successMsg + "を一時保存しました。", isError: false });
        setInputVal('');
        if (onParsed) onParsed();
      } else {
        const displayName = (typeof window !== 'undefined' && localStorage.getItem('my_life_os_username')) || 'ユーザー';
        setFeedback({ text: `🦊 「${displayName}さん、うまく解釈できなかったよ。ハッシュタグをつけて入力してみて！」`, isError: true });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ text: '⚠️ 解析サーバーへの接続エラーです。ハッシュタグ付き（例: #kakeibo）で直接入力してみてください。', isError: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl p-4 sm:p-5 border border-[var(--hud-border)] border-t-[var(--hud-border-top)] bg-[var(--hud-panel)] backdrop-blur-md hud-chamfer shadow-xl relative overflow-hidden transition-all duration-300">
      {/* HUD感のあるデコレーションライン */}
      <div className="absolute right-0 top-0 w-24 h-24 bg-cyan-500 opacity-5 pointer-events-none blur-3xl" />

      <form onSubmit={handleCommandSubmit} className="flex flex-col gap-3">
        <h3 className="text-[10px] font-black tracking-[0.25em] text-cyan-400 uppercase flex items-center gap-1.5 select-none">
          <span>🔮</span> Magic Command Console
        </h3>

        <div className="flex items-center gap-2 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm p-1.5 sm:p-2 min-h-[44px] shadow-inner focus-within:border-cyan-400/70 transition-all">
          <span className="font-mono text-cyan-400 font-bold select-none text-sm pl-2 shrink-0">&gt;_</span>
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            disabled={loading}
            placeholder="例: 勉強 1h #study / 食費 1000 #kakeibo"
            className="min-w-0 flex-1 bg-transparent text-[#f1f5f9] border-0 outline-none text-xs placeholder-[#9ca3af] font-sans py-1.5"
          />
          {loading ? (
            <div className="w-5 h-5 mr-2 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
          ) : (
            <button
              type="submit"
              disabled={!inputVal.trim()}
              className="flex-shrink-0 bg-cyan-600/25 border border-cyan-400/50 hover:bg-cyan-500 hover:text-[#0f131d] disabled:opacity-30 text-cyan-300 text-xs font-bold px-3.5 py-1.5 min-h-[36px] hud-chamfer-sm uppercase tracking-wider transition-all cursor-pointer active:scale-95 flex items-center justify-center"
            >
              Parse
            </button>
          )}
        </div>

        {/* コマンド入力のフィードバックメッセージ */}
        {feedback && (
          <div className={`text-[10px] font-mono font-bold leading-relaxed px-4 py-1.5 hud-chamfer-sm border ${
            feedback.isError
              ? 'bg-red-950/35 border-red-500/40 text-red-300'
              : 'bg-emerald-950/35 border-emerald-500/40 text-emerald-300'
          } animate-in fade-in duration-300`}>
            {feedback.text}
          </div>
        )}

        {/* ヘルプガイド */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[9px] font-mono text-[#cbd5e1] select-none pt-1.5 border-t border-white/10">
          <div><span className="text-amber-400 font-bold">家計簿</span>: 1000 #kakeibo 食費</div>
          <div><span className="text-emerald-400 font-bold">健康</span>: 7.5h 2.0L 😊 #health</div>
          <div><span className="text-cyan-400 font-bold">学習</span>: 2 #study 勉強</div>
          <div><span className="text-[#9ca3af] font-bold">AI自動</span>: 「7h寝て、食費に1000円使った」</div>
        </div>
      </form>
    </div>
  );
}
