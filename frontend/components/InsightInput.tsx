'use client';

import { useState } from "react";
import { postInsightData, type InsightInput as InsightInputData } from "../services/Insight_post";

// 【保守性(Maintainability) / 拡張性(Scalability)】
// 「気づき」と「改善アクション」をセットで管理。単なるログに留まらず成長を促進する設計。
export default function InsightInput({ onResult }: { onResult?: () => void }) {
  const [content, setContent] = useState('');
  const [action, setAction] = useState('');

  const handleSubmit = async () => {
    if (!content || !action) {
      alert('気づきと改善アクションの両方を記入してください！');
      return;
    }
    
    const payload: InsightInputData = {
      content: content,
      action_change: action,
    };
    
    try {
      const result = await postInsightData(payload);
      alert('Insight送信成功！' + JSON.stringify(result));
      setContent('');
      setAction('');
      if (onResult) {
        onResult(); // ダッシュボードを最新状態に再読み込み
      }
    } catch (error) {
      console.error("Insightコンポーネントでの送信エラー:", error);
      alert('エラーが発生しました。バックエンドが起動しているか確認してください。');
    }
  }

  return (
    <div className="p-6 border-2 border-emerald-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md">
      <h2 className="text-xl font-black mb-4 text-emerald-400 tracking-tighter flex items-center">
        <span className="mr-2">💡</span> DAILY INSIGHT
      </h2>
      <div className="space-y-4">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="今日の気づき・学び"
          className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white h-20 text-sm"
        />
        <input
          value={action}
          onChange={(e) => setAction(e.target.value)}
          placeholder="明日からどう変える？"
          className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm"
        />
        <button onClick={handleSubmit} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-2 rounded-lg">
          SAVE TO FUTURE
        </button>
      </div>
    </div>
  );
}