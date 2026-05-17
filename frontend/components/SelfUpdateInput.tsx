'use client';
import { useState } from 'react';
import { postSelfUpdateData, type SelfUpdateInput as SelfUpdateInputData } from "../services/SelfUpdate_post";

export default function SelfUpdateInput({ onResult }: { onResult?: () => void }) {
  const [activity, setActivity] = useState('');
  const [duration, setDuration] = useState(30);

  const handleSubmit = async () => {
    
    if (!activity || duration <= 0) {
      alert('活動名を入力し、活動時間は1分以上にしてください！');
      return;
    }
    
    const payload: SelfUpdateInputData = {
      activity_name: activity,
      duration_minutes: duration,
      category: "skill",
    };

    try {
      const result = await postSelfUpdateData(payload);
      alert('Self-update送信成功！: ' + JSON.stringify(result));
      setActivity('');
      if (onResult) {
        onResult(); // ダッシュボードを最新状態に再読み込み
      }
    } catch (error) {
      console.error("SelfUpdateコンポーネントでの送信エラー:", error);
      alert('エラーが発生しました。バックエンドが起動しているか確認してください。');
    }
  };

  return (
    <div className="p-6 border-2 border-purple-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md">
      <h2 className="text-xl font-black mb-4 text-purple-400 tracking-tighter flex items-center">
        <span className="mr-2">⚡</span> SELF-UPDATE LOG
      </h2>
      <div className="space-y-4">
        <div>
          <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest">Activity</label>
          <input
            type="text"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="例: AWS SAA 学習"
            className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white focus:border-purple-500 outline-none"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest">Duration (min)</label>
          <input
            type="number"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white focus:border-purple-500 outline-none"
          />
        </div>
        <button
          onClick={handleSubmit}
          className="w-full bg-purple-600 hover:bg-purple-500 text-white font-black py-3 rounded-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]"
        >
          UPLOAD EXPERIENCE
        </button>
      </div>
    </div>
  );
}