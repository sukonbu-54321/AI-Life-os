'use client';

import { useState, useEffect, useCallback } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';
import { VisionInput } from '../services/vision_post';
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
      console.warn("Failed to fetch documents", e);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleSubmitVision = () => {
    if (!content || !term || desireLevel === '') {
      alert('目標、期間、達成度のすべてを入力してください！');
      return;
    }

    if (!targetDate) {
      alert('目標日付を選択してください！');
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
      pendingSyncService.addPendingLog('vision', payload);
      alert('目標(Vision)設定を一時保存しました（同期時にPostgreSQLに保存されます）。');
      setContent('');
      setTerm('');
      setDesireLevel('');
      setTargetDate('');
      
      if (onResult) {
        onResult();
      }
    } catch (error) {
      console.error(error);
      alert('保存に失敗しました。');
    }
  };

  return (
    <div className="p-6 border-2 border-cyan-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md h-[400px] flex flex-col justify-between">
      <div className="flex-shrink-0">
        <h2 className="text-xl font-black text-cyan-400 tracking-tighter flex items-center justify-between mb-2">
          <span>🎯 MISSION & DOCUMENT HUB</span>
          <div className="flex gap-1 text-[9px] bg-gray-900 p-0.5 rounded border border-gray-800">
            <button
              onClick={() => setActiveTab('documents')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'documents' ? 'bg-cyan-500 text-black' : 'text-gray-400'}`}
            >
              資料エディタ
            </button>
            <button
              onClick={() => setActiveTab('vision')}
              className={`px-2 py-0.5 rounded font-bold transition-all ${activeTab === 'vision' ? 'bg-cyan-500 text-black' : 'text-gray-400'}`}
            >
              目標設定
            </button>
          </div>
        </h2>
      </div>

      {activeTab === 'documents' ? (
        // --- 資料化エディタ（確定 Markdown ドキュメントの閲覧） ---
        <div className="flex-1 flex flex-col justify-between overflow-hidden text-xs">
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-gray-800 mb-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Exported Documents</span>
              <button 
                onClick={fetchDocuments}
                className="text-[9px] text-cyan-400 hover:underline"
              >
                リスト更新
              </button>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-gray-600 italic py-10 text-center font-mono">保存されたMarkdown資料はありません。チャット画面からエクスポートしてください。</p>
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
            <span>SSOT: PostgreSQL Sync</span>
            <span>Total: {documents.length} docs</span>
          </div>
        </div>
      ) : (
        // --- 目標 (Vision) 設定タブ ---
        <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-gray-800 text-xs">
          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">目標内容</label>
            <input
              type="text"
              placeholder="目標を入力 (例: 2028年サイドFIRE達成)"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white focus:border-cyan-500 outline-none text-xs"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">目標達成予定日 (必須)</label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white focus:border-cyan-500 outline-none text-xs font-mono"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">スパン選択</label>
            <div className="flex gap-2">
              {['short', 'medium', 'long'].map(t => (
                <button
                  key={t}
                  onClick={() => setTerm(t as any)}
                  className={`flex-1 py-1 rounded font-bold text-[10px] ${term === t ? 'bg-cyan-600 text-white' : 'bg-gray-900 border border-gray-800 text-gray-400'}`}
                >
                  {t === 'short' ? '短期' : t === 'medium' ? '中期' : '長期'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">叶えたい度合い (1〜5)</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <button
                  key={level}
                  onClick={() => setDesireLevel(level)}
                  className={`flex-1 py-1 rounded font-bold text-[10px] ${desireLevel === level ? 'bg-cyan-600 text-white' : 'bg-gray-900 border border-gray-800 text-gray-400'}`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSubmitVision}
            className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-black py-2 rounded-xl transition-all"
          >
            Vision目標を一時保存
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
                  📄 DOCUMENT VIEWER [Category: {selectedDoc.category}]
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