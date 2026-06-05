'use client';

import { useState, useEffect, useRef } from 'react';
import { thoughtService, ThoughtMessage } from '../services/thought_service';

export default function AIChat() {
  const [messages, setMessages] = useState<ThoughtMessage[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // 初回ロード時に履歴を取得
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await thoughtService.fetchHistory();
        if (res.success && res.data) {
          setMessages(res.data);
        }
      } catch (e) {
        console.warn("AI対話履歴取得失敗", e);
      }
    };
    loadHistory();
  }, []);

  // メッセージ追加時・ロード完了時に一番下へスクロール
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    const text = inputMessage.trim();
    if (!text) return;

    // ユーザー発言をUIに仮追加
    const tempUserMsg: ThoughtMessage = {
      role: 'user',
      content: text,
      recorded_at: new Date().toISOString()
    };
    
    setMessages(prev => [...prev, tempUserMsg]);
    setInputMessage('');
    setLoading(true);

    try {
      const res = await thoughtService.postChatMessage(text);
      if (res.success && res.data) {
        // バックエンドが保存した正確なデータをUIにマージ
        setMessages(prev => {
          // 仮追加した最後のuser発言を除いて、正式な[user_msg, assistant_msg]を追加
          const filtered = prev.filter(m => m.id !== undefined || m.recorded_at !== tempUserMsg.recorded_at);
          return [...filtered, ...res.data];
        });
      }
    } catch (e) {
      console.error(e);
      // エラー時のフォールバック
      const tempAiMsg: ThoughtMessage = {
        role: 'assistant',
        content: '通信状態が不安定なようだ。今は目の前の作業に集中しよう！',
        recorded_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempAiMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 border-2 border-cyan-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md h-[400px] flex flex-col justify-between">
      <h2 className="text-xl font-black mb-2 text-cyan-400 tracking-tighter flex items-center flex-shrink-0">
        <span className="mr-2">🧠</span> AI STRATEGIC COUNSEL
      </h2>

      {/* スクロールチャットエリア */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4 bg-gray-950/40 border border-gray-900 rounded-xl p-3 scrollbar-thin scrollbar-thumb-gray-800">
        {messages.length === 0 ? (
          <p className="text-xs text-gray-500 text-center py-10">AI参謀との対話をここから開始してください。サイドFIREに向けた戦略的質問を投げかけてみましょう。</p>
        ) : (
          messages.map((msg, index) => (
            <div
              key={index}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2 rounded-xl text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-600/30 text-cyan-200 border border-cyan-500/20 rounded-br-none'
                    : 'bg-gray-900 border border-gray-800 text-gray-300 rounded-bl-none'
                }`}
              >
                {msg.content}
              </div>
              <span className="text-[9px] opacity-40 mt-1 px-1 font-mono">
                {msg.recorded_at ? new Date(msg.recorded_at).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }) : ''}
              </span>
            </div>
          ))
        )}
        {loading && (
          <div className="flex items-center space-x-2 text-[10px] text-cyan-400 opacity-60">
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            <span>AI参謀が深考中...</span>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* 入力エリア */}
      <div className="flex gap-2 flex-shrink-0">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          placeholder="質問・考えを伝える..."
          className="flex-1 bg-gray-900 border border-gray-700 p-2.5 rounded-xl text-white text-xs focus:border-cyan-500 outline-none"
        />
        <button
          onClick={handleSend}
          disabled={loading || !inputMessage.trim()}
          className="bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition-all"
        >
          送信
        </button>
      </div>
    </div>
  );
}
