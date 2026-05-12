'use client';

import { useState } from "react";

export default function InsightInput({ onResult }: { onResult: () => void }) {
  const [content, setContent] = useState('');
  const [action, setAction] = useState('');

  const handleSubmit = async () => {
    if (!content) return;
    try {
      const response = await fetch('http://127.0.0.1:8000/api/v1/insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, action_change: action }),
      });
      if (response.ok) {
        setContent(''); setAction('');
        onResult();
      }
    } catch (e) { console.error(e); }
  };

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