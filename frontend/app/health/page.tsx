'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { postHealthData, postLifeStatusData, fetchStatusHistory } from '../../services/health_post';
import { compressImage } from '../../services/image_compress';
import { validateHealthInput } from '../../services/health_validation';

export default function HealthPage() {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  
  // AI健康診断用のステート (初期値は選択なしのnull)
  const [healthStatus, setHealthStatus] = useState<'excellent' | 'good' | 'bad' | null>(null);
  const [healthNote, setHealthNote] = useState('');
  const [sleepHoursQuick, setSleepHoursQuick] = useState(7.0);
  const [sleepNote, setSleepNote] = useState('');
  const [morningActivity, setMorningActivity] = useState('');
  const [aiRecommendation, setAiRecommendation] = useState('');

  // 1日1回ライフログのステート
  const [sleepHours, setSleepHours] = useState(7.0);
  const [waterIntake, setWaterIntake] = useState(2.0);
  const [exerciseMinutes, setExerciseMinutes] = useState(0);
  const [mealQuality, setMealQuality] = useState<'clean' | 'normal' | 'noise'>('normal');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  async function loadHistory() {
    try {
      const res = await fetchStatusHistory();
      if (res.success) {
        setHistory(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  }

  // クイック健康診断の送信
  async function handlePostHealth(e: React.FormEvent) {
    e.preventDefault();

    const validationPayload = {
      excellent: healthStatus === 'excellent',
      good: healthStatus === 'good',
      bad: healthStatus === 'bad',
      note: healthNote || null,
      sleep_hours: sleepHoursQuick
    };

    const validation = validateHealthInput(validationPayload);
    if (!validation.valid) {
      setMsg({ type: 'error', text: validation.error || '入力内容が正しくありません。' });
      return;
    }

    setLoading(true);
    setMsg({ type: '', text: '' });
    setAiRecommendation('');

    try {
      const res = await postHealthData({
        ...validationPayload,
        sleep_note: sleepNote || null,
        morning_activity: morningActivity || null
      });

      if (res.success) {
        setMsg({ type: 'success', text: '健康状態を送信しました！' });
        if (res.data.recommendation) {
          setAiRecommendation(res.data.recommendation);
        }
        setHealthStatus(null);
        setHealthNote('');
        setSleepNote('');
        setMorningActivity('');
        loadHistory();
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || '健康ログの送信に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 画像変更検知
  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  }

  // 1日1行ライフログ（ステータス）の送信
  async function handlePostLifeStatus(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg({ type: '', text: '' });

    try {
      let base64Image: string | null = null;
      if (selectedImage) {
        // canvas圧縮を実行 (<150KB制限の自動リサイズクオリティ制御)
        base64Image = await compressImage(selectedImage);
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const res = await postLifeStatusData({
        date: todayStr,
        sleep_hours: sleepHours,
        water_intake: waterIntake,
        exercise_minutes: exerciseMinutes,
        meal_quality: mealQuality,
        daily_image: base64Image
      });

      if (res.success) {
        setMsg({ type: 'success', text: '本日の健康ライフログを確定保存しました！' });
        setSelectedImage(null);
        setImagePreview(null);
        loadHistory();
      }
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'ライフログの保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-zinc-900 to-rose-950 text-white p-6 font-sans">
      <header className="max-w-6xl mx-auto flex items-center justify-between mb-8 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-3xl">💪</span>
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-rose-400 to-pink-300 bg-clip-text text-transparent">
              Health Status
            </h1>
            <p className="text-xs text-slate-400">睡眠、水分、朝活のデバッグと自己超越の土台</p>
          </div>
        </div>
        <Link href="/" className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-all">
          ← ダッシュボードへ戻る
        </Link>
      </header>

      {msg.text && (
        <div className={`max-w-6xl mx-auto mb-6 p-4 rounded-xl text-sm font-semibold border ${
          msg.type === 'success' 
            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' 
            : 'bg-red-950/40 border-red-500/30 text-red-300'
        }`}>
          {msg.text}
        </div>
      )}

      {/* AIレコメンデーションポップアップ風表示 */}
      {aiRecommendation && (
        <div className="max-w-6xl mx-auto mb-6 p-6 bg-gradient-to-r from-rose-500/20 to-indigo-500/20 border border-rose-500/30 rounded-2xl shadow-xl">
          <h3 className="text-sm font-extrabold text-rose-300 tracking-wider uppercase mb-2 flex items-center gap-2">
            🤖 AI参謀の健康診断レコメンデーション
          </h3>
          <p className="text-sm text-slate-100 font-semibold leading-relaxed">
            {aiRecommendation}
          </p>
        </div>
      )}

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* 左側：クイック健康診断 ＆ ライフステータス入力 (5段分) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* クイック健康診断入力 */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-md font-bold text-slate-200 mb-4 flex items-center gap-2">
              🩺 クイック健康状態診断
            </h2>
            <form onSubmit={handlePostHealth} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2">現在の状態アイコン</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['excellent', 'good', 'bad'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        setHealthStatus(status);
                        setHealthNote('');
                      }}
                      className={`py-3 rounded-xl border font-bold text-sm transition-all flex flex-col items-center justify-center ${
                        healthStatus === status 
                          ? 'bg-rose-500/20 border-rose-500 text-white shadow-lg shadow-rose-500/10' 
                          : 'bg-slate-950 border-white/10 text-slate-400 hover:bg-slate-900'
                      }`}
                    >
                      <span className="text-2xl mb-1">
                        {status === 'excellent' ? '😆' : status === 'good' ? '🙂' : '😫'}
                      </span>
                      <span className="text-[10px] uppercase">{status}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">睡眠時間 (hours)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={sleepHoursQuick}
                    onChange={(e) => setSleepHoursQuick(Number(e.target.value))}
                    min={0}
                    max={24}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">朝活・活動内容</label>
                  <input
                    type="text"
                    value={morningActivity}
                    onChange={(e) => setMorningActivity(e.target.value)}
                    placeholder="例: ジム、応用情報勉強"
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">自由メモ（note）</label>
                <input
                  type="text"
                  value={healthNote}
                  onChange={(e) => {
                    setHealthNote(e.target.value);
                    if (e.target.value.trim() !== '') {
                      setHealthStatus(null);
                    }
                  }}
                  placeholder="例: 朝起きたら少し頭痛がした"
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg transition-all text-sm"
              >
                診断送信 ＆ AI提案
              </button>
            </form>
          </div>

          {/* 日次ライフログ（1日1回） */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-md font-bold text-slate-200 mb-4 flex items-center gap-2">
              💧 本日の健康ライフログ (1日1回SSOT)
            </h2>
            <form onSubmit={handlePostLifeStatus} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">睡眠時間 (hours)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(Number(e.target.value))}
                    min={0}
                    max={24}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">水分摂取 (L)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={waterIntake}
                    onChange={(e) => setWaterIntake(Number(e.target.value))}
                    min={0}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">運動時間 (minutes)</label>
                  <input
                    type="number"
                    value={exerciseMinutes}
                    onChange={(e) => setExerciseMinutes(Number(e.target.value))}
                    min={0}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1">食事クオリティ</label>
                  <select
                    value={mealQuality}
                    onChange={(e: any) => setMealQuality(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  >
                    <option value="clean">Clean (無添加・健康的)</option>
                    <option value="normal">Normal (一般的な食事)</option>
                    <option value="noise">Noise (ジャンク・暴飲暴食)</option>
                  </select>
                </div>
              </div>

              {/* 圧縮画像アップロード対応 */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">本日の食事写真 (任意, 150KB圧縮制限付き)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2 text-xs text-slate-400 file:mr-4 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-white/10 file:text-slate-200 file:cursor-pointer hover:file:bg-white/20"
                />
                {imagePreview && (
                  <div className="mt-3 relative w-full h-32 rounded-xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center">
                    <img src={imagePreview} alt="Preview" className="object-contain max-h-full max-w-full" />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white rounded-xl font-bold shadow-lg transition-all text-sm"
              >
                ライフログ確定保存
              </button>
            </form>
          </div>

        </div>

        {/* 右側：ライフログ指標推移 ＆ 食事写真ギャラリー (7段分) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* 指標推移履歴リスト */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-200 mb-4">健康ライフログ履歴 (SSOT)</h2>
            <div className="max-h-80 overflow-y-auto space-y-4">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">健康履歴はまだありません。</p>
              ) : (
                history.map((item) => {
                  const brainBuff = item.sleep_hours >= 7.0 && item.water_intake >= 2.0 && item.meal_quality === 'clean';
                  return (
                    <div key={item.id} className="p-4 bg-slate-800/40 border border-white/5 rounded-2xl">
                      <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/5">
                        <span className="text-xs font-bold text-slate-300 font-mono">{item.date}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          brainBuff 
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' 
                            : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {brainBuff ? '🧠 BRAIN BUFF ON' : 'BUFF OFF'}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-4 gap-2 text-center text-xs">
                        <div className="p-2 bg-slate-950/70 rounded-xl">
                          <p className="text-[10px] text-slate-500">睡眠時間</p>
                          <p className="font-bold font-mono text-white mt-0.5">{item.sleep_hours}h</p>
                        </div>
                        <div className="p-2 bg-slate-950/70 rounded-xl">
                          <p className="text-[10px] text-slate-500">水分摂取</p>
                          <p className="font-bold font-mono text-white mt-0.5">{item.water_intake}L</p>
                        </div>
                        <div className="p-2 bg-slate-950/70 rounded-xl">
                          <p className="text-[10px] text-slate-500">運動時間</p>
                          <p className="font-bold font-mono text-white mt-0.5">{item.exercise_minutes}m</p>
                        </div>
                        <div className="p-2 bg-slate-950/70 rounded-xl">
                          <p className="text-[10px] text-slate-500">食事</p>
                          <p className={`font-bold mt-0.5 uppercase ${
                            item.meal_quality === 'clean' ? 'text-green-400' :
                            item.meal_quality === 'noise' ? 'text-red-400' : 'text-amber-400'
                          }`}>{item.meal_quality}</p>
                        </div>
                      </div>
                      
                      {item.has_image && (
                        <div className="mt-3 flex items-center justify-between bg-slate-950/30 border border-white/5 rounded-xl p-2">
                          <span className="text-[10px] text-slate-400 flex items-center gap-1.5">
                            📸 食事記録画像あり
                          </span>
                          <a 
                            href={`${process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006"}/api/v1/status/image/${item.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-rose-400 hover:text-rose-300 font-bold transition-colors"
                          >
                            画像を表示
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 食事写真圧縮履歴ギャラリー */}
          <div className="bg-slate-900/60 backdrop-blur border border-white/10 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-200 mb-4">食事写真圧縮履歴ギャラリー</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-h-80 overflow-y-auto p-1">
              {history.filter(item => item.has_image).length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full">画像履歴はありません。</p>
              ) : (
                history.filter(item => item.has_image).map((item) => (
                  <div key={item.id} className="relative aspect-square bg-slate-950 border border-white/5 rounded-xl overflow-hidden group shadow">
                    <img 
                      src={`${process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006"}/api/v1/status/image/${item.id}`} 
                      alt={`Food ${item.date}`}
                      className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 text-[9px]">
                      <p className="font-bold text-white">{item.date}</p>
                      <p className="text-rose-300">Meal: {item.meal_quality.toUpperCase()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </main>
    </div>
  );
}
