'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { thoughtService, ThoughtMessage } from '../../services/thought_service';

type SavedDocument = {
  id: string | number;
  category: 'idea' | 'insight' | 'doc';
  content: string;
  date?: string;
  created_at?: string;
};

export default function ThoughtPage() {
  const [messages, setMessages] = useState<ThoughtMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [editorContent, setEditorContent] = useState('');
  const [category, setCategory] = useState<'idea' | 'insight' | 'doc'>('insight');
  const [savedDocs, setSavedDocs] = useState<SavedDocument[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // 過去ドキュメントの読み込み
  useEffect(() => {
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
          return `${prev}${separator}### 気づき (${new Date().toLocaleTimeString()})\n\n**すこんぶ:** ${userMsg}\n\n**AI参謀:** ${res.reply}`;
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 font-sans">
      <header className="max-w-6xl mx-auto flex items-center justify-between mb-8 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🧠</span>
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              Think Tank
            </h1>
            <p className="text-xs text-slate-400">AI参謀との壁打ちと日次思考ログのSSOT集約</p>
          </div>
        </div>
        <Link href="/" className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-all">
          ← ダッシュボードへ戻る
        </Link>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* 左側：AI壁打ちチャット (5段分) */}
        <div className="lg:col-span-5 flex flex-col h-[650px] bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
          <div className="p-4 bg-slate-800/80 border-b border-white/10 flex justify-between items-center">
            <span className="font-extrabold text-sm text-indigo-300 flex items-center gap-2">
              <span className="animate-pulse w-2.5 h-2.5 bg-green-500 rounded-full"></span>
              AI参謀チャット (壁打ち)
            </span>
            <button 
              onClick={() => setMessages([])} 
              className="text-xs text-slate-400 hover:text-white transition-colors"
            >
              チャットをクリア
            </button>
          </div>

          {/* メッセージ表示エリア */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-slate-500 mt-12 px-4">
                <span className="text-4xl block mb-2">🤖</span>
                <p className="text-sm">すこんぶさん、現在考えている課題やアイデアを何でも話してください。AI参謀が要点を引き出し、右側のエディタに構造化します。</p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div key={index} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3 text-sm shadow-md leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-blue-600 text-white rounded-tr-none' 
                      : 'bg-slate-800 border border-white/15 text-slate-100 rounded-tl-none'
                  }`}>
                    {msg.content}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 mx-2">
                    {msg.role === 'user' ? 'すこんぶ' : 'AI参謀'}
                  </span>
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-slate-400 text-xs">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-indigo-400 border-t-transparent"></div>
                思考中...
              </div>
            )}
          </div>

          {/* 入力欄 */}
          <div className="p-4 bg-slate-900 border-t border-white/10 flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder="何について壁打ちしますか？"
              className="flex-1 bg-slate-800 border border-white/10 rounded-xl px-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              onClick={handleSendMessage}
              className="px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 rounded-xl text-sm font-bold shadow-lg transition-all"
            >
              送信
            </button>
          </div>
        </div>

        {/* 右側：資料化エディタ ＆ 保存ドキュメント (7段分) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* 資料化エディタ */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-200">Markdown 思考資料化エディタ</h2>
              <div className="flex gap-2">
                <select 
                  value={category} 
                  onChange={(e: any) => setCategory(e.target.value)}
                  className="bg-slate-800 border border-white/10 rounded-lg px-3 py-1 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="insight">気づき / 知見</option>
                  <option value="idea">アイデア</option>
                  <option value="doc">ドキュメント</option>
                </select>
                <button
                  onClick={handleSaveDocument}
                  className="px-4 py-1.5 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 rounded-lg text-xs font-bold shadow transition-all"
                >
                  確定保存 (PostgreSQL)
                </button>
              </div>
            </div>

            {errorMsg && <div className="p-3 bg-red-900/40 border border-red-500/30 text-red-300 rounded-lg text-xs">{errorMsg}</div>}
            {successMsg && <div className="p-3 bg-emerald-900/40 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs">{successMsg}</div>}

            <textarea
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              placeholder="ここにチャットで整理した思考を Markdown 形式でまとめて確定保存します。(5000文字以下)"
              className="w-full h-80 bg-slate-950 border border-white/10 rounded-xl p-4 text-sm font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
            ></textarea>
            <p className="text-[11px] text-slate-500">※「確定保存」を行うと、日次ログのSSOT（Single Source of Truth）としてPostgreSQLに同期・蓄積されます。</p>
          </div>

          {/* 過去保存ログ */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-200 mb-4">保存済みドキュメント一覧</h2>
            <div className="max-h-60 overflow-y-auto space-y-3">
              {savedDocs.length === 0 ? (
                <p className="text-xs text-slate-500">保存されたログはまだありません。</p>
              ) : (
                savedDocs.map((doc) => (
                  <div key={doc.id} className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-white/5 rounded-xl transition-all">
                    <div className="flex justify-between items-start mb-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        doc.category === 'idea' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/25' :
                        doc.category === 'insight' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/25' :
                        'bg-purple-500/20 text-purple-300 border border-purple-500/25'
                      }`}>
                        {doc.category}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">{doc.date || doc.created_at?.split('T')[0]}</span>
                    </div>
                    <pre className="text-xs text-slate-300 whitespace-pre-wrap font-mono line-clamp-3 leading-relaxed">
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
  );
}
