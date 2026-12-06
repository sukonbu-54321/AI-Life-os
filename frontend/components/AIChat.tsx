'use client';

import { useState, useEffect, useRef } from 'react';
import { thoughtService, ThoughtMessage } from '../services/thought_service';
import { pendingSyncService } from '../services/pending_sync_service';

interface AIChatProps {
  username?: string;
  brainBuff?: boolean;
  debugAlert?: string | null;
  kakeiboStatus?: string;
  onCommitComplete?: () => void;
}

export default function AIChat({
  username,
  brainBuff = false,
  debugAlert = null,
  kakeiboStatus = "未設定",
  onCommitComplete
}: AIChatProps) {
  const [messages, setMessages] = useState<ThoughtMessage[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [docCategory, setDocCategory] = useState<'idea' | 'insight' | 'doc'>('idea');
  const [docContent, setDocContent] = useState<string>('');
  const [storedUsername, setStoredUsername] = useState<string>('ユーザー');

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('my_life_os_username');
      if (saved) setStoredUsername(saved);
    }
  }, []);

  const displayName = username || storedUsername || 'ユーザー';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    const text = inputMessage.trim();
    if (!text) return;

    const newMsg: ThoughtMessage = { role: 'user', content: text };
    const updatedMessages = [...messages, newMsg];
    setMessages(updatedMessages);
    setInputMessage('');
    setLoading(true);

    try {
      // 揮発性の会話履歴をAPIに渡し、返答を受け取る
      const res = await thoughtService.postChatMessage(text, updatedMessages);
      if (res.success && res.reply) {
        setMessages(prev => [...prev, { role: 'assistant', content: res.reply }]);
      }
    } catch (e) {
      console.error(e);
      setMessages(prev => [
        ...prev, 
        { role: 'assistant', content: '通信状態が不安定なようだ。今は目の前の作業に集中しよう！' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // チャット履歴全体をMarkdownドキュメントとして構造化
  const generateMarkdown = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    let md = `# AI参謀 壁打ちログ - ${todayStr}\n\n`;
    messages.forEach(msg => {
      const roleLabel = msg.role === 'user' ? '👤 ユーザー' : '🦊 AI参謀';
      md += `### ${roleLabel}\n${msg.content}\n\n`;
    });
    return md;
  };

  const handleCommitClick = () => {
    if (messages.length === 0) {
      alert("コミットする会話がありません。AI参謀と壁打ちを行ってください！");
      return;
    }
    setDocContent(generateMarkdown());
    setIsModalOpen(true);
  };

  const handleSaveDocument = async () => {
    if (!docContent.trim()) return;

    try {
      await pendingSyncService.addPendingLog('insight', {
        category: docCategory,
        content: docContent
      });
      
      alert(`思考ログを一時保存しました（カテゴリ: ${docCategory}）。\nダッシュボードの同期ボタンを押してPostgreSQLに確定保存してください。`);
      setIsModalOpen(false);
      
      if (onCommitComplete) {
        onCommitComplete();
      }
    } catch (e) {
      console.error(e);
      alert("保存に失敗しました。");
    }
  };

  return (
    <div className="p-4 sm:p-5 border border-[var(--hud-border)] border-t-[var(--hud-border-top)] bg-[var(--hud-panel)] backdrop-blur-md hud-chamfer shadow-xl w-full h-full min-h-[300px] flex flex-col justify-between relative text-[#f1f5f9]">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-cyan-400 tracking-tighter flex items-center mb-1.5">
          <span className="mr-1.5">🧠</span> AI STRATEGIC COUNSEL
        </h2>
        {/* AI参謀のステータス表示 */}
        <p className="text-[10px] text-[#cbd5e1] font-bold bg-[var(--hud-input)] p-2 hud-chamfer-sm border border-cyan-500/25 mb-2 leading-relaxed">
          🦊 「{displayName}さん、現在の家計簿ペースは
          <span className={kakeiboStatus === "順調！" ? "text-emerald-400" : kakeiboStatus === "要警戒！" ? "text-red-400" : "text-[#9ca3af]"}>
            {kakeiboStatus === "順調！" ? "順調" : kakeiboStatus === "要警戒！" ? "要警戒" : "未設定"}
          </span>
          ！今日の脳バフ状態：
          <span className={`ml-1 px-1.5 py-0.5 hud-chamfer-sm font-black ${brainBuff ? 'bg-amber-500 text-[#0d0f14] animate-pulse' : 'bg-white/10 text-[#cbd5e1]'}`}>
            {brainBuff ? '活性化中 🔥' : '通常'}
          </span>
          」
        </p>
      </div>

      {/* スクロールチャットエリア */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-3 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm p-3 scrollbar-thin relative">
        {/* 自律的デバッグアラート */}
        {debugAlert && (
          <div className="bg-red-950/60 border border-red-500/70 text-red-300 p-3 hud-chamfer-sm text-[10px] leading-relaxed font-bold mb-3 shadow-[0_0_12px_rgba(239,68,68,0.25)] animate-pulse">
            ⚠️ 【防衛認知デバッグアラート】
            <p className="mt-1">{debugAlert}</p>
          </div>
        )}

        {messages.length === 0 ? (
          <p className="text-xs text-[#9ca3af] text-center py-10 font-mono">
            AI参謀との対話をここから開始してください。サイドFIREに向けた戦略的質問を投げかけてみましょう。（※ログは確定ボタンを押すまでDBへ送信されません）
          </p>
        ) : (
          messages.map((msg, index) => (
            <div
              key={index}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2 hud-chamfer-sm text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-600/25 text-[#f1f5f9] border border-cyan-400/40'
                    : 'bg-[var(--hud-panel)] border border-white/10 text-[#cbd5e1]'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex items-center space-x-2 text-[10px] text-cyan-400">
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            <span>AI参謀が深考中...</span>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* 入力 ＆ コミットボタン */}
      <div className="flex gap-2 flex-shrink-0">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          placeholder="質問・考えを伝える..."
          className="flex-1 bg-[var(--hud-input)] border border-white/15 p-2.5 hud-chamfer-sm text-[#f1f5f9] placeholder-[#9ca3af] text-xs focus:border-cyan-400 outline-none"
        />
        <button
          onClick={handleSend}
          disabled={loading || !inputMessage.trim()}
          className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-[#f1f5f9] font-bold px-3.5 py-2.5 hud-chamfer-sm text-xs transition-all cursor-pointer"
        >
          送信
        </button>
        {messages.length > 0 && (
          <button
            onClick={handleCommitClick}
            className="bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] font-bold px-3 py-2.5 hud-chamfer-sm text-xs transition-all cursor-pointer"
            title="会話をMarkdownとして確定・エクスポート"
          >
            確定保存
          </button>
        )}
      </div>

      {/* 確定エクスポート用モーダルダイアログ */}
      {isModalOpen && (
        <div className="absolute inset-0 bg-[#0d0f14]/95 backdrop-blur-md hud-chamfer flex flex-col justify-between p-5 z-20 border border-cyan-500/60">
          <div>
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-widest mb-3">
              📝 壁打ち内容のMarkdownエクスポート
            </h3>

            <label className="block text-[10px] text-[#9ca3af] font-bold mb-1">カテゴリー</label>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as any)}
              className="w-full bg-[var(--hud-input)] border border-white/15 p-2 hud-chamfer-sm text-[#f1f5f9] text-xs mb-3 focus:border-emerald-500 outline-none"
            >
              <option value="idea">idea (連想発想・アイデア)</option>
              <option value="insight">insight (気づき・知恵)</option>
              <option value="doc">doc (資料・ログ)</option>
            </select>

            <label className="block text-[10px] text-[#9ca3af] font-bold mb-1">Markdownコンテンツ (編集可能・最大5000字)</label>
            <textarea
              value={docContent}
              onChange={(e) => setDocContent(e.target.value)}
              className="w-full bg-[var(--hud-input)] border border-white/15 p-2 hud-chamfer-sm text-[#f1f5f9] text-[10px] h-36 font-mono resize-none focus:border-emerald-500 outline-none"
              maxLength={5000}
            />
          </div>

          <div className="flex gap-2 text-xs font-bold mt-2">
            <button
              onClick={() => setIsModalOpen(false)}
              className="flex-1 bg-[var(--hud-panel)] border border-white/15 text-[#cbd5e1] py-2 hud-chamfer-sm cursor-pointer"
            >
              キャンセル
            </button>
            <button
              onClick={handleSaveDocument}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] py-2 hud-chamfer-sm cursor-pointer"
            >
              ログに一時保存
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
