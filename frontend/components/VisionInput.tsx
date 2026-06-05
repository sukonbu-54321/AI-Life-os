'use client';

import { useState } from 'react';
import { postVisionData, VisionInput } from '../services/vision_post';

interface VisionInputComponentProps {
  onResult?: () => void;
}

export default function VisionInputComponent({ onResult }: VisionInputComponentProps) {
  const [content, setContent] = useState('');
  const [term, setTerm] = useState<'short' | 'medium' | 'long' | ''>('');
  const [desireLevel, setDesireLevel] = useState<number | ''>('');
  const [targetDate, setTargetDate] = useState('');

  const handleSubmit = async () => {
    // 【完全性(Integrity)】バリデーションチェック。不完全なデータを送らせないバリケードをUI層に構築。
    if (!content || !term || desireLevel === '') {
      alert('目標、期間、達成度のすべてを入力してください！');
      return;
    }

    // 【完全性(Integrity)】目標日付の必須バリデーション（未選択時は保存処理をブロック）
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
      const result = await postVisionData(payload);
      alert('Vision設定完了！: ' + JSON.stringify(result.data));
      // 入力クリア
      setContent('');
      setTerm('');
      setDesireLevel('');
      setTargetDate('');
      
      // ダッシュボードのリフレッシュトリガー
      if (onResult) {
        onResult();
      }
    } catch (error: unknown) {
      console.error("Visionコンポーネントでの送信エラー:", error);
      const errorMessage = error instanceof Error
        ? error.message
        : 'エラーが発生しました。バックエンドが起動しているか確認してください。';
      alert(errorMessage);
    }
  };

  return (
    <div className="p-4 border rounded-lg shadow-md w-full max-w-md bg-white text-black">
      <h2 className="text-xl font-bold mb-4 text-center">🎯 目標 (Vision) </h2>

      {/* 目標入力欄 */}
      <div className="mb-4">
        <label className="block text-xs mb-1 text-gray-600 font-bold">目標内容</label>
        <input
          type="text"
          placeholder="目標を入力 (例: ゲーミングホテル生活)"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full p-2 border rounded"
        />
      </div>

      {/* 目標達成予定日ピッカー */}
      <div className="mb-4">
        <label className="block text-xs mb-1 text-gray-600 font-bold">目標達成予定日 (必須)</label>
        <input
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          className="w-full p-2 border rounded font-mono text-sm"
        />
      </div>

      {/* 期間選択ボタン */}
      <div className="mb-4">
        <label className="block text-xs mb-1 text-gray-600 font-bold">スパン選択</label>
        <div className="flex gap-2">
          <button onClick={() => setTerm('short')} className={`flex-1 p-2 rounded font-bold ${term === 'short' ? 'bg-blue-200' : 'bg-gray-100'}`}>短期</button>
          <button onClick={() => setTerm('medium')} className={`flex-1 p-2 rounded font-bold ${term === 'medium' ? 'bg-blue-200' : 'bg-gray-100'}`}>中期</button>
          <button onClick={() => setTerm('long')} className={`flex-1 p-2 rounded font-bold ${term === 'long' ? 'bg-blue-200' : 'bg-gray-100'}`}>長期</button>
        </div>
      </div>

      {/* 達成度選択ボタン（1〜5のみ。6以上は選ばせない物理的ガード） */}
      <div className="mb-4">
        <label className="block text-sm mb-1 text-gray-600 font-bold">叶えたい度合い (1〜5)</label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((level) => (
            <button
              key={level}
              onClick={() => setDesireLevel(level)}
              className={`flex-1 p-2 rounded font-bold ${desireLevel === level ? 'bg-green-300' : 'bg-gray-100'}`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <button onClick={handleSubmit} className="w-full bg-gray-800 text-white p-2 rounded font-bold hover:bg-gray-900">
        Visionを保存
      </button>
    </div>
  );
}