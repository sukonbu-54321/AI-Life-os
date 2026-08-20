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
        pendingSyncService.addPendingLog('vision', payload);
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
    <div className="p-4 sm:p-5 border-2 border-cyan-500/30 bg-black/25 rounded-2xl shadow-xl w-full h-full min-h-[340px] flex flex-col justify-between">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-cyan-400 tracking-tighter flex items-center justify-between mb-2">
          <span>🎯 目標設定 & 資料一覧</span>
          <div className="flex gap-1 text-[9px] bg-gray-900 p-0.5 rounded border border-gray-800">
            <button
              onClick={() => setActiveTab('documents')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'documents' ? 'bg-cyan-500 text-black' : 'text-gray-400'}`}
            >
              資料一覧
            </button>
            <button
              onClick={() => setActiveTab('vision')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'vision' ? 'bg-cyan-500 text-black' : 'text-gray-400'}`}
            >
              目標入力
            </button>
          </div>
        </h2>
      </div>

      {activeTab === 'documents' ? (
        // --- 資料化エディタ ---
        <div className="flex-1 flex flex-col justify-between overflow-hidden text-xs">
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-gray-800 mb-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">保存した資料</span>
              <button 
                onClick={fetchDocuments}
                className="text-[9px] text-cyan-400 hover:underline"
              >
                更新
              </button>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-gray-600 italic py-10 text-center font-mono">保存された資料はありません。</p>
            ) : (
              <div className="space-y-1.5">
                {documents.map(doc => (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoc(doc)}
                    className="p-2 rounded-lg bg-gray-900/60 border border-gray-850 hover:border-cyan-500/40 cursor-pointer transition-all flex justify-between items-center"
                  >
                    <div className="truncate flex-1 font-bold text-gray-300">
                      <span className="text-[9px] px-1 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/40 mr-1.5 font-mono">
                        {doc.category}
                      </span>
                      {doc.content.split('\n')[0].replace('# ', '') || "無題のドキュメント"}
                    </div>
                    <span className="text-[9px] text-gray-500 font-mono ml-2">
                      {new Date(doc.created_at).toLocaleDateString('sv-SE')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-[9px] text-gray-500 font-mono border-t border-gray-900 pt-2 flex justify-between">
            <span>保存件数: {documents.length} 件</span>
          </div>
        </div>
      ) : (
        // --- 目標設定タブ ---
        <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-gray-800 text-xs">
          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">目標内容</label>
            <input
              type="text"
              placeholder="目標を入力 (例: IT資格の取得、〇〇の達成)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-black/45 border border-cyan-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">目標達成予定日 (必須)</label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full bg-black/45 border border-cyan-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">目標期間</label>
            <div className="flex gap-2">
              {['short', 'medium', 'long'].map(t => (
                <button
                  key={t}
                  onClick={() => setTerm(t as any)}
                  className={`flex-1 py-2.5 min-h-[40px] rounded-lg font-bold text-xs transition-all active:scale-95 ${term === t ? 'bg-cyan-600 text-white shadow-md' : 'bg-gray-900/80 border border-gray-800 text-gray-400 hover:text-white'}`}
                >
                  {t === 'short' ? '短期' : t === 'medium' ? '中期' : '長期'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-70 block mb-1">重要度 (1〜5)</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  onClick={() => setDesireLevel(level)}
                  className={`flex-1 py-2.5 min-h-[40px] rounded-lg font-bold text-xs transition-all active:scale-95 ${desireLevel === level ? 'bg-cyan-600 text-white shadow-md' : 'bg-gray-900/80 border border-gray-800 text-gray-400 hover:text-white'}`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSubmitVision}
            className="w-full min-h-[44px] bg-cyan-600 hover:bg-cyan-500 text-white font-black py-2.5 rounded-xl transition-all text-sm shadow-md active:scale-95"
          >
            目標を保存する
          </button>
        </div>
      )}

      {/* 資料ビューアモーダル */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#14161d] border-2 border-cyan-500/40 rounded-2xl w-full max-w-lg p-6 shadow-2xl flex flex-col justify-between h-[450px]">
            <div>
              <div className="flex justify-between items-center border-b border-gray-900 pb-2 mb-3">
                <span className="text-xs font-black text-cyan-400 uppercase font-mono tracking-widest">
                  📄 資料詳細 [{selectedDoc.category}]
                </span>
                <span className="text-[10px] text-gray-500 font-mono">
                  {new Date(selectedDoc.created_at).toLocaleString('sv-SE')}
                </span>
              </div>
              <textarea
                readOnly
                value={selectedDoc.content}
                className="w-full bg-gray-950 border border-gray-900 rounded-lg p-4 text-xs text-gray-300 font-mono h-[320px] resize-none outline-none overflow-y-auto"
              />
            </div>
            
            <button
              onClick={() => setSelectedDoc(null)}
              className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 rounded-lg text-xs mt-3 transition-all"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}