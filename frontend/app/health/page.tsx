'use client';

import { useState, useEffect } from 'react';
import { postHealthData, postLifeStatusData, fetchStatusHistory } from '../../services/health_post';
import { compressImage } from '../../services/image_compress';
import { validateHealthInput } from '../../services/health_validation';
import SpokeNav, { useLifeOsTheme } from '@/components/SpokeNav';

export default function HealthPage() {
  const [theme, setTheme] = useLifeOsTheme();
  const isLaferrari = theme === 'laferrari';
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
    <div
      suppressHydrationWarning
      data-theme={theme}
      className={`min-h-screen flex flex-col text-[#f1f5f9] ${
        isLaferrari
          ? 'bg-[#12141a] font-laferrari hud-grid-bg-red hud-scanlines'
          : 'bg-[#141926] font-universal hud-grid-bg hud-scanlines'
      }`}
    >
      <SpokeNav theme={theme} onThemeChange={setTheme} />

      <div className="flex-1 p-4 sm:p-6 relative z-10">
        <header className="max-w-6xl mx-auto flex items-center justify-between mb-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className={`px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${isLaferrari ? 'bg-red-500/15 border-red-400/40 text-amber-300' : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'}`}>05</span>
            <span className="text-2xl">💪</span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f1f5f9]">
                Health Status
              </h1>
              <p className="text-xs text-[#9ca3af]">睡眠、水分、朝活のデバッグと自己超越の土台</p>
            </div>
          </div>
        </header>

        {msg.text && (
          <div className={`max-w-6xl mx-auto mb-6 p-4 hud-chamfer-sm text-sm font-semibold border ${
            msg.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/50 border-red-500/40 text-red-300'
          }`}>
            {msg.text}
          </div>
        )}

        {/* AIレコメンデーションポップアップ風表示 */}
        {aiRecommendation && (
          <div className="max-w-6xl mx-auto mb-6 p-6 bg-[var(--hud-panel)] backdrop-blur-md border border-cyan-500/40 border-t-white/20 hud-chamfer shadow-xl">
            <h3 className="text-sm font-extrabold text-cyan-400 tracking-wider uppercase mb-2 flex items-center gap-2">
              🤖 AI参謀の健康診断レコメンデーション
            </h3>
            <p className="text-sm text-[#f1f5f9] font-semibold leading-relaxed">
              {aiRecommendation}
            </p>
          </div>
        )}

        <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* 左側：クイック健康診断 ＆ ライフステータス入力 (5段分) */}
          <div className="lg:col-span-5 flex flex-col gap-6">

            {/* クイック健康診断入力 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                🩺 クイック健康状態診断
              </h2>
              <form onSubmit={handlePostHealth} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-2">現在の状態アイコン</label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['excellent', 'good', 'bad'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          setHealthStatus(status);
                          setHealthNote('');
                        }}
                        className={`py-3 hud-chamfer-sm border font-bold text-sm transition-all flex flex-col items-center justify-center cursor-pointer ${
                          healthStatus === status
                            ? status === 'bad'
                              ? 'bg-red-500/20 border-red-400 text-[#f1f5f9]'
                              : 'bg-emerald-500/20 border-emerald-400 text-[#f1f5f9]'
                            : 'bg-[var(--hud-input)] border-white/10 text-[#9ca3af] hover:border-white/25'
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
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">睡眠時間 (hours)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={sleepHoursQuick}
                      onChange={(e) => setSleepHoursQuick(Number(e.target.value))}
                      min={0}
                      max={24}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">朝活・活動内容</label>
                    <input
                      type="text"
                      value={morningActivity}
                      onChange={(e) => setMorningActivity(e.target.value)}
                      placeholder="例: 運動、勉強、読書"
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">自由メモ（note）</label>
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
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm cursor-pointer"
                >
                  診断送信 ＆ AI提案
                </button>
              </form>
            </div>

            {/* 日次ライフログ（1日1回） */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                💧 本日の健康ライフログ (1日1回SSOT)
              </h2>
              <form onSubmit={handlePostLifeStatus} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">睡眠時間 (hours)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={sleepHours}
                      onChange={(e) => setSleepHours(Number(e.target.value))}
                      min={0}
                      max={24}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">水分摂取 (L)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={waterIntake}
                      onChange={(e) => setWaterIntake(Number(e.target.value))}
                      min={0}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">運動時間 (minutes)</label>
                    <input
                      type="number"
                      value={exerciseMinutes}
                      onChange={(e) => setExerciseMinutes(Number(e.target.value))}
                      min={0}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">食事クオリティ</label>
                    <select
                      value={mealQuality}
                      onChange={(e: any) => setMealQuality(e.target.value)}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                    >
                      <option value="clean" className="bg-[#0f131d]">Clean (無添加・健康的)</option>
                      <option value="normal" className="bg-[#0f131d]">Normal (一般的な食事)</option>
                      <option value="noise" className="bg-[#0f131d]">Noise (ジャンク・暴飲暴食)</option>
                    </select>
                  </div>
                </div>

                {/* 圧縮画像アップロード対応 */}
                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">本日の食事写真 (任意, 150KB圧縮制限付き)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-xs text-[#cbd5e1] file:mr-4 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-[#f1f5f9] file:cursor-pointer hover:file:bg-emerald-500"
                  />
                  {imagePreview && (
                    <div className="mt-3 relative w-full h-32 hud-chamfer-sm overflow-hidden border border-white/15 bg-[var(--hud-input)] flex items-center justify-center">
                      <img src={imagePreview} alt="Preview" className="object-contain max-h-full max-w-full" />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm cursor-pointer"
                >
                  ライフログ確定保存
                </button>
              </form>
            </div>

          </div>

          {/* 右側：ライフログ指標推移 ＆ 食事写真ギャラリー (7段分) */}
          <div className="lg:col-span-7 flex flex-col gap-6">

            {/* 指標推移履歴リスト */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">健康ライフログ履歴 (SSOT)</h2>
              <div className="max-h-80 overflow-y-auto space-y-4 scrollbar-thin">
                {history.length === 0 ? (
                  <p className="text-xs text-[#9ca3af]">健康履歴はまだありません。</p>
                ) : (
                  history.map((item) => {
                    const brainBuff = item.sleep_hours >= 7.0 && item.water_intake >= 2.0 && item.meal_quality === 'clean';
                    return (
                      <div key={item.id} className="p-4 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm">
                        <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/10">
                          <span className="text-xs font-bold text-[#cbd5e1] font-mono">{item.date}</span>
                          <span className={`px-2 py-0.5 hud-chamfer-sm text-[9px] font-bold ${
                            brainBuff
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                              : 'bg-white/5 text-[#9ca3af]'
                          }`}>
                            {brainBuff ? '🧠 BRAIN BUFF ON' : 'BUFF OFF'}
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center text-xs">
                          <div className="p-2 bg-[var(--hud-panel)] hud-chamfer-sm">
                            <p className="text-[10px] text-[#9ca3af]">睡眠時間</p>
                            <p className="font-bold font-mono text-[#f1f5f9] mt-0.5">{item.sleep_hours}h</p>
                          </div>
                          <div className="p-2 bg-[var(--hud-panel)] hud-chamfer-sm">
                            <p className="text-[10px] text-[#9ca3af]">水分摂取</p>
                            <p className="font-bold font-mono text-[#f1f5f9] mt-0.5">{item.water_intake}L</p>
                          </div>
                          <div className="p-2 bg-[var(--hud-panel)] hud-chamfer-sm">
                            <p className="text-[10px] text-[#9ca3af]">運動時間</p>
                            <p className="font-bold font-mono text-[#f1f5f9] mt-0.5">{item.exercise_minutes}m</p>
                          </div>
                          <div className="p-2 bg-[var(--hud-panel)] hud-chamfer-sm">
                            <p className="text-[10px] text-[#9ca3af]">食事</p>
                            <p className={`font-bold mt-0.5 uppercase ${
                              item.meal_quality === 'clean' ? 'text-emerald-400' :
                              item.meal_quality === 'noise' ? 'text-red-400' : 'text-amber-400'
                            }`}>{item.meal_quality}</p>
                          </div>
                        </div>

                        {item.has_image && (
                          <div className="mt-3 flex items-center justify-between bg-[var(--hud-panel)] border border-white/10 hud-chamfer-sm p-2">
                            <span className="text-[10px] text-[#cbd5e1] flex items-center gap-1.5">
                              📸 食事記録画像あり
                            </span>
                            <a
                              href={`${process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006"}/api/v1/status/image/${item.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-cyan-400 hover:text-cyan-300 font-bold transition-colors"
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
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">食事写真圧縮履歴ギャラリー</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-h-80 overflow-y-auto p-1 scrollbar-thin">
                {history.filter(item => item.has_image).length === 0 ? (
                  <p className="text-xs text-[#9ca3af] col-span-full">画像履歴はありません。</p>
                ) : (
                  history.filter(item => item.has_image).map((item) => (
                    <div key={item.id} className="relative aspect-square bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm overflow-hidden group shadow">
                      <img
                        src={`${process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006"}/api/v1/status/image/${item.id}`}
                        alt={`Food ${item.date}`}
                        className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-2.5 text-[9px]">
                        <p className="font-bold text-[#f1f5f9]">{item.date}</p>
                        <p className="text-emerald-300">Meal: {item.meal_quality.toUpperCase()}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </main>
      </div>
    </div>
  );
}
