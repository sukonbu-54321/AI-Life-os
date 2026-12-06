'use client';

import { useState, useEffect, useCallback } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';
import { VisionInput, postVisionData } from '../services/vision_post';
import { thoughtService } from '../services/thought_service';

interface VisionInputComponentProps {
  onResult?: () => void;
}

export default function VisionInputComponent({ onResult }: VisionInputComponentProps) {
  const [activeTab, setActiveTab] = useState<'vision' | 'documents'>('documents');

  // Vision States
  const [content, setContent] = useState('');
  const [term, setTerm] = useState<'short' | 'medium' | 'long' | ''>('');
  const [desireLevel, setDesireLevel] = useState<number | ''>('');
  const [targetDate, setTargetDate] = useState('');

  // Documents States
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<any | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await thoughtService.fetchSavedDocuments();
      if (res.success && res.data) {
        setDocuments(res.data);
      }
    } catch (e) {
      console.warn("資料の取得に失敗しました", e);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleSubmitVision = async () => {
    if (!content || !term || desireLevel === '') {
      alert('目標内容、目標期間、達成度のすべてを入力してください。');
      return;
    }

    if (!targetDate) {
      alert('目標達成予定日を選択してください。');
      return;
    }

    const payload: VisionInput = {
      content,
      term: term as 'short' | 'medium' | 'long',
      desireLevel: Number(desireLevel),
      startDate: new Date().toISOString(),
      targetDate: new Date(targetDate).toISOString(),
    };

    try {
      // APIへ直接送信して保存
      await postVisionData(payload);
      alert('目標を設定・保存しました！');
      setContent('');
      setTerm('');
      setDesireLevel('');
      setTargetDate('');
      
      if (onResult) {
        onResult();
      }
    } catch (error) {
      console.warn("オンライン保存エラーのためオフライン保存に切り替えます", error);
      try {
        await pendingSyncService.addPendingLog('vision', payload);
        alert('目標を一時保存しました（オンライン復帰時に自動同期されます）。');
        setContent('');
        setTerm('');
        setDesireLevel('');
        setTargetDate('');
        if (onResult) {
          onResult();
        }
      } catch (err) {
        console.error(err);
        alert('目標の保存に失敗しました。');
      }
    }
  };

  return (
    <div className="p-4 sm:p-5 border border-[var(--hud-border)] border-t-[var(--hud-border-top)] bg-[var(--hud-input)]/70 hud-chamfer-sm shadow-inner w-full h-full min-h-[340px] flex flex-col justify-between text-[#f1f5f9]">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-cyan-400 tracking-tighter flex items-center justify-between mb-2">
          <span>🎯 目標設定 & 資料一覧</span>
          <div className="flex gap-1 text-[9px] bg-[var(--hud-input)] p-0.5 hud-chamfer-sm border border-white/10">
            <button
              onClick={() => setActiveTab('documents')}
              className={`px-2 py-0.5 hud-chamfer-sm font-bold transition-all cursor-pointer ${activeTab === 'documents' ? 'bg-cyan-500 text-[#0f131d]' : 'text-[#9ca3af]'}`}
            >
              資料一覧
            </button>
            <button
              onClick={() => setActiveTab('vision')}
              className={`px-2 py-0.5 hud-chamfer-sm font-bold transition-all cursor-pointer ${activeTab === 'vision' ? 'bg-cyan-500 text-[#0f131d]' : 'text-[#9ca3af]'}`}
            >
              目標入力
            </button>
          </div>
        </h2>
      </div>

      {activeTab === 'documents' ? (
        // --- 資料化エディタ ---
        <div className="flex-1 flex flex-col justify-between overflow-hidden text-xs">
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin mb-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider">保存した資料</span>
              <button
                onClick={fetchDocuments}
                className="text-[9px] text-cyan-400 hover:underline cursor-pointer"
              >
                更新
              </button>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-[#9ca3af] italic py-10 text-center font-mono">保存された資料はありません。</p>
            ) : (
              <div className="space-y-1.5">
                {documents.map(doc => (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoc(doc)}
                    className="p-2.5 hud-chamfer-sm bg-[var(--hud-panel)] border border-white/10 hover:border-cyan-400/50 cursor-pointer transition-all flex justify-between items-center"
                  >
                    <div className="truncate flex-1 font-bold text-[#f1f5f9]">
                      <span className="text-[9px] px-1.5 py-0.5 hud-chamfer-sm bg-cyan-950/70 text-cyan-300 border border-cyan-500/35 mr-1.5 font-mono">
                        {doc.category}
                      </span>
                      {doc.content.split('\n')[0].replace('# ', '') || "無題のドキュメント"}
                    </div>
                    <span className="text-[9px] text-[#9ca3af] font-mono ml-2">
                      {new Date(doc.created_at).toLocaleDateString('sv-SE')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-[9px] text-[#9ca3af] font-mono border-t border-white/10 pt-2 flex justify-between">
            <span>保存件数: {documents.length} 件</span>
          </div>
        </div>
      ) : (
        // --- 目標設定タブ ---
        <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-3 pr-1 scrollbar-thin text-xs">
          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">目標内容</label>
            <input
              type="text"
              placeholder="例: 資格取得、スキルアップ、目標達成"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-cyan-400 transition-all"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">目標達成予定日 (必須)</label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm py-2.5 px-3 text-base sm:text-sm text-[#f1f5f9] focus:outline-none focus:border-cyan-400 transition-all font-mono"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">目標期間</label>
            <div className="flex gap-2">
              {['short', 'medium', 'long'].map(t => (
                <button
                  key={t}
                  onClick={() => setTerm(t as any)}
                  className={`flex-1 py-2.5 min-h-[40px] hud-chamfer-sm font-bold text-xs transition-all active:scale-95 cursor-pointer ${term === t ? 'bg-cyan-600 text-[#f1f5f9] shadow-md' : 'bg-[var(--hud-panel)] border border-white/10 text-[#9ca3af] hover:text-[#f1f5f9]'}`}
                >
                  {t === 'short' ? '短期' : t === 'medium' ? '中期' : '長期'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-[#9ca3af] block mb-1">重要度 (1〜5)</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  onClick={() => setDesireLevel(level)}
                  className={`flex-1 py-2.5 min-h-[40px] hud-chamfer-sm font-bold text-xs transition-all active:scale-95 cursor-pointer ${desireLevel === level ? 'bg-amber-500 text-[#0d0f14] shadow-md' : 'bg-[var(--hud-panel)] border border-white/10 text-[#9ca3af] hover:text-[#f1f5f9]'}`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSubmitVision}
            className="w-full min-h-[44px] bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] font-black py-2.5 hud-chamfer-sm transition-all text-sm shadow-md active:scale-95 cursor-pointer"
          >
            目標を保存する
          </button>
        </div>
      )}

      {/* 資料ビューアモーダル */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--hud-panel-solid)] border border-cyan-500/45 border-t-white/20 hud-chamfer w-full max-w-lg p-6 shadow-2xl flex flex-col justify-between h-[450px]">
            <div>
              <div className="flex justify-between items-center border-b border-white/10 pb-2 mb-3">
                <span className="text-xs font-black text-cyan-400 uppercase font-mono tracking-widest">
                  📄 資料詳細 [{selectedDoc.category}]
                </span>
                <span className="text-[10px] text-[#9ca3af] font-mono">
                  {new Date(selectedDoc.created_at).toLocaleString('sv-SE')}
                </span>
              </div>
              <textarea
                readOnly
                value={selectedDoc.content}
                className="w-full bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm p-4 text-xs text-[#cbd5e1] font-mono h-[320px] resize-none outline-none overflow-y-auto"
              />
            </div>

            <button
              onClick={() => setSelectedDoc(null)}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] font-bold py-2 hud-chamfer-sm text-xs mt-3 transition-all cursor-pointer"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}