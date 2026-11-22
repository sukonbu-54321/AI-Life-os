'use client';

import { useState, useEffect } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';
import { compressImage } from '../services/image_compress';

interface HealthInputComponentProps {
  onResult?: () => void;
}

function getAuthHeaders(includeJsonContentType = false): HeadersInit {
    const headers: Record<string, string> = {};
    if (includeJsonContentType) {
        headers["Content-Type"] = "application/json";
    }
    if (typeof window !== "undefined") {
        const token = localStorage.getItem("my_life_os_token");
      if (token){
        headers["Authorization"] = `Bearer ${token}`;
      }    
    }
    return headers;
}

export default function HealthInputComponent({ onResult }: HealthInputComponentProps) {
  // Daily Life Status States
  const [sleepHours, setSleepHours] = useState<number>(7.0);
  const [waterIntake, setWaterIntake] = useState<number>(2.0);
  const [exerciseMinutes, setExerciseMinutes] = useState<number>(30);
  const [mealQuality, setMealQuality] = useState<'clean' | 'normal' | 'noise'>('normal');
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [imageUploadedToday, setImageUploadedToday] = useState<boolean>(false);

  // Check if image already uploaded today on client-side
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const uploadDate = localStorage.getItem('my_life_os_image_uploaded_date');
    if (uploadDate === today) {
      setImageUploadedToday(true);
    }
  }, []);

  const dataURLtoBlob = (dataurl: string): Blob => {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  // Quick Emoji preset populator
  const applyEmojiPreset = (preset: 'excellent' | 'good' | 'bad') => {
    if (preset === 'excellent') {
      setSleepHours(8.0);
      setWaterIntake(2.5);
      setExerciseMinutes(45);
      setMealQuality('clean');
    } else if (preset === 'good') {
      setSleepHours(7.0);
      setWaterIntake(2.0);
      setExerciseMinutes(20);
      setMealQuality('normal');
    } else if (preset === 'bad') {
      setSleepHours(5.5);
      setWaterIntake(1.0);
      setExerciseMinutes(0);
      setMealQuality('noise');
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (imageUploadedToday) {
      alert("画像のアップロードは1日1回のみに制限されています（容量防衛ポリシー）。");
      return;
    }

    try {
      setUploading(true);
      // フロントエンドでの圧縮・リサイズ
      const compressedB64 = await compressImage(file);
      setBase64Image(compressedB64);

      // Multipart Form Dataでサーバーへ画像アップロード
      const blob = dataURLtoBlob(compressedB64);
      const formData = new FormData();
      formData.append('file', blob, 'daily_image.jpg');

      const healthApiUrl = process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006";
      const res = await fetch(`${healthApiUrl}/api/v1/status/upload-image`, {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`アップロード失敗: ${res.status}`);
      }

      const result = await res.json();
      if (result.success && result.image_url) {
        setUploadedImageUrl(result.image_url);
      } else {
        throw new Error('画像の保存処理に失敗しました。');
      }
    } catch (err) {
      console.error(err);
      alert("画像のアップロードに失敗しました。");
      setBase64Image(null);
      setUploadedImageUrl(null);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = () => {
    const today = new Date().toISOString().split('T')[0];
    
    const payload = {
      date: today,
      sleep_hours: sleepHours,
      water_intake: waterIntake,
      exercise_minutes: exerciseMinutes,
      meal_quality: mealQuality,
      daily_image: uploadedImageUrl
    };

    try {
      pendingSyncService.addPendingLog('health', payload);
      alert('健康ライフログを一時保存しました。\n同期時にDBに保存されます。');
      
      if (uploadedImageUrl) {
        localStorage.setItem('my_life_os_image_uploaded_date', today);
        setImageUploadedToday(true);
      }
      
      if (onResult) {
        onResult();
      }
    } catch (err) {
      console.error(err);
      alert("保存に失敗しました。");
    }
  };

  return (
    <div className="p-4 sm:p-5 border-2 border-emerald-500/30 bg-black/25 rounded-2xl shadow-xl w-full h-full min-h-[340px] flex flex-col justify-between">
      <div className="shrink-0">
        <h2 className="text-sm sm:text-base font-black text-emerald-400 tracking-tighter flex items-center mb-2">
          <span className="mr-1.5">🌱</span> HEALTH & LIFE STATUS
        </h2>
        
        {/* クイックコンディション選択プリセット */}
        <div className="mb-3">
          <span className="text-[9px] font-bold opacity-50 uppercase tracking-widest block mb-1">Condition Preset (ワンクリック入力)</span>
          <div className="flex gap-4">
            <button 
              onClick={() => applyEmojiPreset('excellent')}
              className="text-2xl p-2 bg-gray-900 border border-gray-800 hover:border-emerald-500 rounded-xl transition-all"
              title="調子最高！(8h睡眠, 2.5L水分, クリーン食)"
            >
              😊
            </button>
            <button 
              onClick={() => applyEmojiPreset('good')}
              className="text-2xl p-2 bg-gray-900 border border-gray-800 hover:border-emerald-500 rounded-xl transition-all"
              title="通常モード (7h睡眠, 2L水分, 通常食)"
            >
              😐
            </button>
            <button 
              onClick={() => applyEmojiPreset('bad')}
              className="text-2xl p-2 bg-gray-900 border border-gray-800 hover:border-red-500 rounded-xl transition-all"
              title="注意・不調 (5.5h睡眠, 1L水分, ノイズ食)"
            >
              😨
            </button>
          </div>
        </div>
      </div>

      {/* フォーム入力エリア */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-thumb-gray-800 mb-3 text-xs">
        
        {/* 睡眠 ＆ 水分スライダー */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">
              睡眠時間: <span className="text-emerald-400 font-bold">{sleepHours.toFixed(1)}h</span>
            </label>
            <input 
              type="range" 
              min="0" 
              max="15" 
              step="0.5"
              value={sleepHours}
              onChange={(e) => setSleepHours(Number(e.target.value))}
              className="w-full accent-emerald-500 bg-gray-800 rounded"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold opacity-50 block mb-0.5">
              水分補給量: <span className="text-emerald-400 font-bold">{waterIntake.toFixed(1)}L</span>
            </label>
            <input 
              type="range" 
              min="0" 
              max="5" 
              step="0.1"
              value={waterIntake}
              onChange={(e) => setWaterIntake(Number(e.target.value))}
              className="w-full accent-emerald-500 bg-gray-800 rounded"
            />
          </div>
        </div>

        {/* 運動時間 */}
        <div>
          <label className="text-[10px] font-bold opacity-70 block mb-1">
            運動時間: <span className="text-emerald-400 font-bold">{exerciseMinutes} 分</span>
          </label>
          <input 
            type="number"
            value={exerciseMinutes}
            onChange={(e) => setExerciseMinutes(Number(e.target.value))}
            className="w-full bg-black/45 border border-emerald-900/60 rounded-lg py-2.5 px-3 text-base sm:text-sm text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
            min="0"
          />
        </div>

        {/* 食事クオリティトグル */}
        <div>
          <label className="text-[10px] font-bold opacity-70 block mb-1">食事のクオリティ</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 'clean' as const, label: 'クリーン食', color: 'border-emerald-500 text-emerald-400 bg-emerald-950/20' },
              { value: 'normal' as const, label: '通常食', color: 'border-gray-500 text-gray-300 bg-gray-900/30' },
              { value: 'noise' as const, label: 'ノイズ食', color: 'border-red-500 text-red-400 bg-red-950/20' },
            ].map(item => (
              <button
                key={item.value}
                onClick={() => setMealQuality(item.value)}
                className={`py-2.5 min-h-[38px] rounded-lg border font-bold text-xs transition-all active:scale-95 ${
                  mealQuality === item.value 
                    ? item.color + ' border-2 shadow-sm'
                    : 'border-gray-800 text-gray-400 hover:border-gray-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 1日1回画像アップロード */}
        <div>
          <label className="text-[10px] font-bold opacity-70 block mb-1">
            今日のログ画像（1日1回制限・最大150KB圧縮）
          </label>
          {imageUploadedToday ? (
            <div className="p-2.5 border border-emerald-900 bg-emerald-950/20 text-emerald-400 rounded-lg text-xs text-center font-bold">
              ✓ 本日の画像アップロードは完了しています
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleImageChange}
                disabled={uploading}
                className="w-full text-xs bg-gray-900 border border-gray-800 p-2 rounded-lg text-gray-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500 cursor-pointer disabled:opacity-50 min-h-[44px]"
              />
            </div>
          )}
          {uploading && (
            <p className="text-[10px] text-cyan-400 mt-1 animate-pulse">📤 画像を圧縮・サーバーにアップロード中...</p>
          )}
          {uploadedImageUrl && !uploading && (
            <p className="text-[10px] text-emerald-400 mt-1">✓ サーバーへのアップロード完了</p>
          )}
          {base64Image && (
            <div className="mt-2 flex items-center gap-2">
              <img 
                src={base64Image} 
                alt="Compressed preview" 
                className="w-12 h-12 object-cover rounded border border-gray-700" 
              />
              <span className="text-[9px] text-gray-400 font-mono">
                圧縮プレビュー (~{(base64Image.length * 0.75 / 1024).toFixed(1)}KB)
              </span>
            </div>
          )}
        </div>
      </div>

      <button 
        onClick={handleSubmit}
        disabled={uploading}
        className="w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black py-2.5 rounded-xl transition-all flex-shrink-0 text-sm shadow-md active:scale-95"
      >
        健康ログを一時保存
      </button>
    </div>
  );
}