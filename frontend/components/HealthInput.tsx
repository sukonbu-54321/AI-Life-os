'use client'; // Next.jsでボタンクリックなどの「動き」をつけるための魔法の言葉

import { useState } from 'react';
import { postHealthData, HealthInput } from '../services/health_post';

export default function HealthInputComponent({ onResult }: { onResult: (msg: string) => void }) {
  const [activeStatus, setActiveStatus] = useState<'excellent' | 'good' | 'bad' | 'note' | null>(null);
  const [noteText, setNoteText] = useState('');
  const [sleepScore, setSleepScore] = useState<string>('');
  const [sleepNote, setSleepNote] = useState('');
  const [morningActivity, setMorningActivity] = useState('');

  const handleSubmit = async () => {
    // もし emoji も note も選択されておらず、睡眠や朝活も入力されていない場合エラー
    const hasStatus = !!activeStatus;
    const hasSleep = sleepScore !== '' || sleepNote.trim() !== '';
    const hasMorning = morningActivity.trim() !== '';

    if (!hasStatus && !hasSleep && !hasMorning) {
      alert('健康状態、睡眠、または朝活のいずれかを入力してください！');
      return;
    }

    const payload = {
      excellent: activeStatus === 'excellent',
      good: activeStatus === 'good',
      bad: activeStatus === 'bad',
      note: activeStatus === 'note' ? noteText : null,
      sleep_score: sleepScore ? Number(sleepScore) : null,
      sleep_note: sleepNote.trim() || null,
      morning_activity: morningActivity.trim() || null,
    };

    try {
      const result = await postHealthData(payload);
      alert('健康・ライフログの送信に成功しました！');
      
      // 入力のクリア
      setActiveStatus(null);
      setNoteText('');
      setSleepScore('');
      setSleepNote('');
      setMorningActivity('');
      
      // 親コンポーネントを再描画
      onResult(result?.data?.recommendation || "記録完了");
    } catch (error) {
      console.error("送信エラー:", error);
      alert('エラーが発生しました。バックエンドが起動しているか確認してください。');
    }
  };

  return (
    <div className="p-6 border-2 border-emerald-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md">
      <h2 className="text-xl font-black mb-4 text-emerald-400 tracking-tighter flex items-center">
        <span className="mr-2">🌱</span> HEALTH & LIFE LOG
      </h2>
      
      <div className="space-y-4">
        {/* コンディション選択 */}
        <div>
          <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-2">Condition (どれか1つ)</label>
          <div className="flex gap-4">
            <button 
              onClick={() => { setActiveStatus('excellent'); setNoteText(''); }}
              className={`text-3xl p-3 rounded-xl transition-all ${activeStatus === 'excellent' ? 'bg-emerald-600/30 border-2 border-emerald-500' : 'bg-gray-900 border border-gray-800 hover:border-gray-700'}`}
            >
              😊
            </button>
            <button 
              onClick={() => { setActiveStatus('good'); setNoteText(''); }}
              className={`text-3xl p-3 rounded-xl transition-all ${activeStatus === 'good' ? 'bg-emerald-600/30 border-2 border-emerald-500' : 'bg-gray-900 border border-gray-800 hover:border-gray-700'}`}
            >
              😐
            </button>
            <button 
              onClick={() => { setActiveStatus('bad'); setNoteText(''); }}
              className={`text-3xl p-3 rounded-xl transition-all ${activeStatus === 'bad' ? 'bg-emerald-600/30 border-2 border-emerald-500' : 'bg-gray-900 border border-gray-800 hover:border-gray-700'}`}
            >
              😨
            </button>
          </div>
        </div>

        {/* 自由記述状態 */}
        <div>
          <input 
            type="text" 
            placeholder="その他の状態（自由記述）" 
            value={noteText}
            onChange={(e) => {
              setActiveStatus('note');
              setNoteText(e.target.value);
            }}
            className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-emerald-500 outline-none"
          />
        </div>

        {/* 睡眠スコア & メモ */}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1">
            <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Sleep Score</label>
            <input 
              type="number" 
              placeholder="0-100" 
              value={sleepScore}
              onChange={(e) => setSleepScore(e.target.value)}
              min="0"
              max="100"
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-emerald-500 outline-none"
            />
          </div>
          <div className="col-span-2">
            <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Sleep Note</label>
            <input 
              type="text" 
              placeholder="例: Nellマットレス最高！" 
              value={sleepNote}
              onChange={(e) => setSleepNote(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        {/* 朝活ログ */}
        <div>
          <label className="text-[10px] font-bold opacity-50 uppercase tracking-widest block mb-1">Morning Activity (朝活)</label>
          <input 
            type="text" 
            placeholder="例: 朝6時半にジムに行った (自己投資連動)" 
            value={morningActivity}
            onChange={(e) => setMorningActivity(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-sm focus:border-emerald-500 outline-none"
          />
        </div>

        <button 
          onClick={handleSubmit}
          className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-lg transition-all transform hover:scale-[1.02] active:scale-[0.98]"
        >
          UPLOAD LIFE LOG
        </button>
      </div>
    </div>
  );
}