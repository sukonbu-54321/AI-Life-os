// frontend/components/HealthInput.tsx
'use client'; // Next.jsでボタンクリックなどの「動き」をつけるための魔法の言葉

import { useState } from 'react';
import { postHealthData, HealthInput } from '../services/health_post';

export default function HealthInputComponent() {
  // 鉄の掟：選ばれているのは「1つだけ」を保証するステート
  const [activeStatus, setActiveStatus] = useState<'excellent' | 'good' | 'bad' | 'note' | null>(null);
  const [noteText, setNoteText] = useState('');

  // 送信ボタンを押した時の処理
  const handleSubmit = async () => {
    if (!activeStatus) {
      alert('ステータスかメモのいずれか1つを入力してください！');
      return;
    }

    // バックエンドが求める形（HealthInput）にデータを組み立てる
    const payload: HealthInput = {
      excellent: activeStatus === 'excellent',
      good: activeStatus === 'good',
      bad: activeStatus === 'bad',
      note: activeStatus === 'note' ? noteText : null,
    };

    try {
      // クエスト6で作った通信係を呼び出す！
      const result = await postHealthData(payload);
      alert('送信成功！: ' + JSON.stringify(result.data));
    } catch (error) {
      //　受け取った error 変数をコンソール出力で「使用」する
      console.error("HealthInputコンポーネントでの送信エラー:", error);
      alert('エラーが発生しました。バックエンドが起動しているか確認してください。');
    }
  };

  return (
    <div className="p-4 border rounded-lg shadow-md max-w-md bg-white text-black">
      <h2 className="text-xl font-bold mb-4">今日の状態は？</h2>
      
      <div className="flex gap-4 mb-4">
        {/* ボタンを押すと、他の選択が解除される（排他制御） */}
        <button 
          onClick={() => { setActiveStatus('excellent'); setNoteText(''); }}
          className={`text-3xl p-2 rounded ${activeStatus === 'excellent' ? 'bg-blue-200' : 'bg-gray-100'}`}
        >
          😊
        </button>
        <button 
          onClick={() => { setActiveStatus('good'); setNoteText(''); }}
          className={`text-3xl p-2 rounded ${activeStatus === 'good' ? 'bg-blue-200' : 'bg-gray-100'}`}
        >
          😐
        </button>
        <button 
          onClick={() => { setActiveStatus('bad'); setNoteText(''); }}
          className={`text-3xl p-2 rounded ${activeStatus === 'bad' ? 'bg-blue-200' : 'bg-gray-100'}`}
        >
          😨
        </button>
      </div>

      <div className="mb-4">
        {/* 文字を入力し始めると、アイコンの選択が解除される */}
        <input 
          type="text" 
          placeholder="その他の状態（自由記述）" 
          value={noteText}
          onChange={(e) => {
            setActiveStatus('note');
            setNoteText(e.target.value);
          }}
          className="w-full p-2 border rounded"
        />
      </div>

      <button 
        onClick={handleSubmit}
        className="w-full bg-blue-600 text-white p-2 rounded font-bold hover:bg-blue-700"
      >
        送信する
      </button>
    </div>
  );
}