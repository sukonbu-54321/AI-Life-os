'use client';

import { useState, useEffect } from 'react';
import { thoughtService, ThoughtMessage } from '../../services/thought_service';
import SpokeNav, { useLifeOsTheme } from '@/components/SpokeNav';

type SavedDocument = {
  id: string | number;
  category: 'idea' | 'insight' | 'doc';
  content: string;
  date?: string;
  created_at?: string;
};

export default function ThoughtPage() {
  const [theme, setTheme] = useLifeOsTheme();
  const isLaferrari = theme === 'laferrari';
  const [displayName, setDisplayName] = useState('ユーザー');
  const [messages, setMessages] = useState<ThoughtMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [category, setCategory] = useState<'idea' | 'insight' | 'doc'>('insight');
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // 過去ドキュメントの読み込み・ユーザー名取得
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('my_life_os_username');
      if (saved) setDisplayName(saved);
    }
    loadSavedDocuments();
  }, []);

  async function loadSavedDocuments() {
    try {
      const res = await thoughtService.fetchSavedDocuments();
      if (res.success) {
        setSavedDocs(res.data);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('保存済みドキュメントの読み込みに失敗しました。');
    }
  }

  // AIチャット送信
  async function handleSendMessage() {
    if (!inputMessage.trim() || loading) return;
    setErrorMsg('');
    setSuccessMsg('');
    const userMsg = inputMessage;
    setInputMessage('');
    
    const newMessages: ThoughtMessage[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    try {
      // 履歴は直近の10件程度を送る
      const chatHistory = messages.slice(-10);
      const res = await thoughtService.postChatMessage(userMsg, chatHistory);
      if (res.success) {
        setMessages([...newMessages, { role: 'assistant', content: res.reply }]);
        
        // チャットの内容を編集エディタに自動で追記していく（Markdown資料化のアシスト）
        setEditorContent((prev) => {
          const separator = prev ? '\n\n---\n\n' : '';
          return `${prev}${separator}### 気づき (${new Date().toLocaleTimeString()})\n\n**${displayName}:** ${userMsg}\n\n**AI参謀:** ${res.reply}`;
        });
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('AI参謀との通信に失敗しました。');
    } finally {
      setLoading(false);
    }
  }

  // 確定保存
  async function handleSaveDocument() {
    if (!editorContent.trim()) {
      setErrorMsg('エディタの内容が空です。');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    
    try {
      const res = await thoughtService.saveThoughtDocument({
        category,
        content: editorContent,
      });
      if (res.success) {
        setSuccessMsg('思考ドキュメントをPostgreSQL（SSOT）に確定保存しました！');
        setEditorContent('');
        loadSavedDocuments();
      }
    } catch (err: unknown) {
      console.error(err);
      if (err instanceof Error) {
        setErrorMsg(err.message || 'ドキュメントの保存に失敗しました。');
      } else {
        setErrorMsg('ドキュメントの保存に失敗しました。');
      }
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
            <span className={`px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${isLaferrari ? 'bg-red-500/15 border-red-400/40 text-amber-300' : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'}`}>02</span>
            <span className="text-2xl">🧠</span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f1f5f9]">
                Think Tank
              </h1>
              <p className="text-xs text-[#9ca3af]">AI参謀との壁打ちと日次思考ログのSSOT集約</p>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* 左側：AI壁打ちチャット (5段分) */}
          <div className="lg:col-span-5 flex flex-col h-[650px] bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer overflow-hidden shadow-2xl">
            <div className="p-4 bg-[var(--hud-input)]/80 border-b border-white/10 flex justify-between items-center">
              <span className="font-extrabold text-sm text-cyan-400 flex items-center gap-2">
                <span className="animate-pulse w-2.5 h-2.5 bg-emerald-400 rounded-full"></span>
                AI参謀チャット (壁打ち)
              </span>
              <button
                onClick={() => setMessages([])}
                className="text-xs text-[#9ca3af] hover:text-[#f1f5f9] transition-colors cursor-pointer"
              >
                チャットをクリア
              </button>
            </div>

            {/* メッセージ表示エリア */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
              {messages.length === 0 ? (
                <div className="text-center text-[#9ca3af] mt-12 px-4">
                  <span className="text-4xl block mb-2">🤖</span>
                  <p className="text-sm">{displayName}さん、現在考えている課題やアイデアを何でも話してください。AI参謀が要点を引き出し、右側のエディタに構造化します。</p>
                </div>
              ) : (
                messages.map((msg, index) => (
                  <div key={index} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] hud-chamfer-sm p-3 text-sm shadow-md leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-cyan-600/30 border border-cyan-400/40 text-[#f1f5f9]'
                        : 'bg-[var(--hud-input)] border border-white/10 text-[#cbd5e1]'
                    }`}>
                      {msg.content}
                    </div>
                    <span className="text-[10px] text-[#9ca3af] mt-1 mx-2">
                      {msg.role === 'user' ? displayName : 'AI参謀'}
                    </span>
                  </div>
                ))
              )}
              {loading && (
                <div className="flex items-center gap-2 text-cyan-400 text-xs">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-cyan-400 border-t-transparent"></div>
                  思考中...
                </div>
              )}
            </div>

            {/* 入力欄 */}
            <div className="p-4 bg-[var(--hud-input)] border-t border-white/10 flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="何について壁打ちしますか？"
                className="flex-1 bg-[var(--hud-panel)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400"
              />
              <button
                onClick={handleSendMessage}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] hud-chamfer-sm text-sm font-bold shadow-lg transition-all cursor-pointer"
              >
                送信
              </button>
            </div>
          </div>

          {/* 右側：資料化エディタ ＆ 保存ドキュメント (7段分) */}
          <div className="lg:col-span-7 flex flex-col gap-6">

            {/* 資料化エディタ */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl flex flex-col gap-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-lg font-bold text-[#f1f5f9]">Markdown 思考資料化エディタ</h2>
                <div className="flex gap-2">
                  <select
                    value={category}
                    onChange={(e: any) => setCategory(e.target.value)}
                    className="bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-3 py-1 text-xs text-[#f1f5f9] focus:outline-none"
                  >
                    <option value="insight" className="bg-[#0f131d]">気づき / 知見</option>
                    <option value="idea" className="bg-[#0f131d]">アイデア</option>
                    <option value="doc" className="bg-[#0f131d]">ドキュメント</option>
                  </select>
                  <button
                    onClick={handleSaveDocument}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm text-xs font-bold shadow transition-all cursor-pointer"
                  >
                    確定保存 (PostgreSQL)
                  </button>
                </div>
              </div>

              {errorMsg && <div className="p-3 bg-red-950/50 border border-red-500/40 text-red-300 hud-chamfer-sm text-xs">{errorMsg}</div>}
              {successMsg && <div className="p-3 bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 hud-chamfer-sm text-xs">{successMsg}</div>}

              <textarea
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                placeholder="ここにチャットで整理した思考を Markdown 形式でまとめて確定保存します。(5000文字以下)"
                className="w-full h-80 bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-4 text-sm font-mono text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400 resize-none leading-relaxed"
              ></textarea>
              <p className="text-[11px] text-[#9ca3af]">※「確定保存」を行うと、日次ログのSSOT（Single Source of Truth）としてPostgreSQLに同期・蓄積されます。</p>
            </div>

            {/* 過去保存ログ */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">保存済みドキュメント一覧</h2>
              <div className="max-h-60 overflow-y-auto space-y-3 scrollbar-thin">
                {savedDocs.length === 0 ? (
                  <p className="text-xs text-[#9ca3af]">保存されたログはまだありません。</p>
                ) : (
                  savedDocs.map((doc) => (
                    <div key={doc.id} className="p-3 bg-[var(--hud-input)] hover:border-cyan-400/40 border border-white/10 hud-chamfer-sm transition-all">
                      <div className="flex justify-between items-start mb-2">
                        <span className={`px-2 py-0.5 hud-chamfer-sm text-[10px] font-bold uppercase tracking-wider ${
                          doc.category === 'idea' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                          doc.category === 'insight' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' :
                          'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {doc.category}
                        </span>
                        <span className="text-[10px] text-[#9ca3af] font-mono">{doc.date || doc.created_at?.split('T')[0]}</span>
                      </div>
                      <pre className="text-xs text-[#cbd5e1] whitespace-pre-wrap font-mono line-clamp-3 leading-relaxed">
                        {doc.content}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </main>
      </div>
    </div>
  );
}
