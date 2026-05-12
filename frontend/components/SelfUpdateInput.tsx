'use client';
import { useState } from 'react';

export default function SelfUpdateInput({ onResult }: { onResult: () => void }) {
  const [activity, setActivity] = useState('');
  const [duration, setDuration] = useState(30);

  const handleSubmit = async () => {
    if (!activity) return;

    try {
      const response = await fetch('http://127.0.0.1:8000/api/v1/self-investment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity_name: activity,
          duration_minutes: duration,
          category: 'skill', // 将来的に選択可能にする
          impact_score: (duration / 60) * 0.001, // 1時間で0.001%ブースト（仮）
        }),
      });

      if (response.ok) {
        setActivity('');
        onResult(); // ダッシュボード全体を再読込
      }
    } catch (error) {
      console.error('自己投資記録失敗', error);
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