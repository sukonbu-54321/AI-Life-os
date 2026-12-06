// frontend/app/calendar/page.tsx
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { calendarService, CalendarEvent, Routine } from "@/services/calendar_post";
import { postVisionData } from "@/services/vision_post";
import SpokeNav, { useLifeOsTheme } from "@/components/SpokeNav";
import { binarySearchByDateKey, DateIndexedItem } from "@/utils/algorithms";

export default function CalendarPage() {
  const [theme, setTheme] = useLifeOsTheme();
  const isLaferrari = theme === "laferrari";
  // --- 状態管理 ---
  const [selectedDate, setSelectedDate] = useState(new Date()); 
  const [viewMode, setViewMode] = useState<"day" | "week" | "month">("month");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [holidays, setHolidays] = useState<Record<string, string>>({});
  
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  
  // ルーティンフォーム用
  const [routineTitle, setRoutineTitle] = useState("");
  const [routineHour, setRoutineHour] = useState(9);

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<{ delta: number; completed_tasks: number; latest_vision?: any } | null>(null);

  // カレンダーフォーム・目標用ステート
  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [goals, setGoals] = useState({
    monthly: ""
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    type: "event" as "event" | "task", title: "", date: "", hour: 9, endHour: 10, repeat: "none", description: ""
  });

  // --- 1. 定期タイマー ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const currentDateStr = currentTime.toDateString();
  const lastDateRef = useRef(currentDateStr);

  const currentHour = useMemo(() => currentTime.getHours(), [currentTime]);

  // --- 2. データ取得・同期 ---
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const sd = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1).toISOString();
      const ed = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 2, 0).toISOString();

      let savedBase = 0;
      if (typeof window !== 'undefined') {
        const localBase = localStorage.getItem('my_life_os_base_defense');
        if (localBase) {
          savedBase = Number(localBase);
        }
      }

      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
      const summaryHeaders: HeadersInit = { "Content-Type": "application/json" };
      if (typeof window !== "undefined") {
        const token = localStorage.getItem("my_life_os_token");
        if (token) {
          summaryHeaders["Authorization"] = `Bearer ${token}`;
        }
      }
      const [fetchedEvents, fetchedRoutines, summaryRes] = await Promise.all([
        calendarService.getEvents(sd, ed),
        calendarService.getRoutines(),
        fetch(`${apiBaseUrl}/api/v1/summary?base_defense_balance=${savedBase}`, { headers: summaryHeaders })
          .then((res) => res.ok ? res.json() : { success: false, data: null })
          .catch((e) => {
            console.warn("サマリー取得失敗", e);
            return { success: false, data: null };
          })
      ]);

      setEvents(fetchedEvents);
      setRoutines(fetchedRoutines);
      if (summaryRes.success && summaryRes.data) {
        setSummary(summaryRes.data);
        if (summaryRes.data.latest_vision?.content) {
          setGoals({ monthly: summaryRes.data.latest_vision.content });
        }
      }
    } catch (error) {
      console.error("データ同期エラー:", error);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (lastDateRef.current !== currentDateStr) {
      lastDateRef.current = currentDateStr;
      fetchAllData();
    }
  }, [currentDateStr, fetchAllData]);

  useEffect(() => {
    Promise.resolve().then(() => {
      fetchAllData();
    });
    fetch("https://holidays-jp.github.io/api/v1/date.json")
      .then(res => res.json())
      .then(data => setHolidays(data))
      .catch(e => console.error("祝日取得失敗:", e));
  }, [fetchAllData]);

  const completedMissionsCount = useMemo(() => {
    return events.filter(e => e.is_completed).length;
  }, [events]);

  const currentTimePosition = useMemo(() => {
    const hourRowHeight = 45; // 日ビューの各時間枠 h-[45px] に合わせる
    return (currentTime.getHours() * hourRowHeight) + (currentTime.getMinutes() * (hourRowHeight / 60));
  }, [currentTime]);

  const formattedSelectedDate = useMemo(() => {
    return `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
  }, [selectedDate]);

  const getDateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // 週表示（日曜始まり: 日、月、火、水、木、金、土）
  const weekDays = useMemo(() => {
    const current = new Date(selectedDate);
    const day = current.getDay(); // 0:日, 1:月...
    const sunday = new Date(current.setDate(current.getDate() - day));
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(sunday); d.setDate(sunday.getDate() + i); return d;
    });
  }, [selectedDate]);

  // 月表示（日曜始まり: 日、月、火、水、木、金、土）
  const monthWeeks = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDiff = firstDay.getDay(); // 日曜日(0)から何日目か
    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - startDiff);
    const weeks = [];
    const current = new Date(startDate);
    while (current <= lastDay || current.getDay() !== 0) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        week.push(new Date(current));
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
      if (current > lastDay && current.getDay() === 0) break;
    }
    return weeks;
  }, [selectedDate]);

  // イベントを1回だけ前処理: 単発イベントは日付昇順ソート(二分探索 O(log N + K))、毎週は曜日別ハッシュ(O(1))
  const indexedEvents = useMemo(() => {
    const daily: CalendarEvent[] = [];
    const weeklyByDay = new Map<number, CalendarEvent[]>();
    const singles: DateIndexedItem<CalendarEvent>[] = [];

    for (const item of events) {
      if (item.repeat === "daily") {
        daily.push(item);
      } else if (item.repeat === "weekly") {
        const dow = new Date(item.start_time).getDay();
        const bucket = weeklyByDay.get(dow);
        if (bucket) bucket.push(item);
        else weeklyByDay.set(dow, [item]);
      } else {
        singles.push({
          dateKey: new Date(item.start_time).toLocaleDateString("sv-SE"),
          item,
        });
      }
    }
    singles.sort((a, b) => (a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0));
    return { daily, weeklyByDay, singles };
  }, [events]);

  const getFilteredItems = useCallback((dateStr: string) => {
    const dow = new Date(dateStr).getDay();
    const weekly = indexedEvents.weeklyByDay.get(dow) ?? [];
    const matchedSingles = binarySearchByDateKey(indexedEvents.singles, dateStr);
    if (indexedEvents.daily.length === 0 && weekly.length === 0) {
      return matchedSingles;
    }
    return [...indexedEvents.daily, ...weekly, ...matchedSingles];
  }, [indexedEvents]);

  // 目標保存処理
  const handleSaveGoal = async () => {
    if (!goals.monthly.trim()) return;
    try {
      await postVisionData({
        content: goals.monthly,
        term: 'medium',
        desireLevel: 5,
        startDate: new Date().toISOString(),
        targetDate: new Date(selectedDate.getFullYear(), 11, 31).toISOString()
      });
      setIsEditingGoals(false);
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("目標の保存に失敗しました");
    }
  };

  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    try {
      await calendarService.createRoutine(routineTitle, routineHour);
      setRoutineTitle("");
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("習慣の登録に失敗しました: " + (e as Error).message);
    }
  };

  const handleToggleRoutine = async (id: number) => {
    try {
      await calendarService.toggleRoutine(id);
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("更新に失敗しました: " + (e as Error).message);
    }
  };

  const handleDeleteRoutine = async (id: number) => {
    if (!window.confirm("この習慣を削除しますか？")) return;
    try {
      await calendarService.deleteRoutine(id);
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("習慣の削除に失敗しました: " + (e as Error).message);
    }
  };

  const openNewModal = (dateStr: string, hour = 9) => {
    setEditingItemId(null);
    setFormData({ type: "event", title: "", date: dateStr, hour, endHour: hour + 1, repeat: "none", description: "" });
    setIsModalOpen(true);
  };

  const openEditModal = (item: CalendarEvent) => {
    const sDate = new Date(item.start_time); const eDate = new Date(item.end_time);
    setEditingItemId(item.id);
    setFormData({
      type: item.type, title: item.title, date: sDate.toLocaleDateString("sv-SE"),
      hour: sDate.getHours(), endHour: eDate.getHours(), repeat: item.repeat, description: item.description || ""
    });
    setIsModalOpen(true);
  };

  const saveItem = async () => {
    if (!formData.title || !formData.date) return;
    const startIso = new Date(`${formData.date}T${String(formData.hour).padStart(2, "0")}:00:00`).toISOString();
    const endIso = new Date(`${formData.date}T${String(formData.endHour).padStart(2, "0")}:00:00`).toISOString();
    try {
      if (editingItemId) await calendarService.deleteEvent(editingItemId);
      await calendarService.createEvent({
        title: formData.title, description: formData.description, start_time: startIso, end_time: endIso,
        is_completed: false, type: formData.type, repeat: formData.repeat
      });
      setIsModalOpen(false);
      await fetchAllData();
    } catch (e) { alert("保存に失敗しました: " + (e as Error).message); }
  };

  const toggleComplete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try { await calendarService.toggleStatus(id); await fetchAllData(); } catch (error) { console.error(error); alert("完了状態の変更に失敗しました: " + (error as Error).message); }
  };

  const deleteItem = async () => {
    if (!editingItemId || !confirm("この予定を削除しますか？")) return;
    try { await calendarService.deleteEvent(editingItemId); setIsModalOpen(false); await fetchAllData(); } catch (e) { console.error(e); alert("削除に失敗しました: " + (e as Error).message); }
  };

  return (
    <div
      suppressHydrationWarning
      data-theme={theme}
      className={`min-h-screen md:h-screen md:overflow-hidden flex flex-col text-[#f1f5f9] ${
        isLaferrari
          ? "bg-[#12141a] font-laferrari hud-grid-bg-red hud-scanlines"
          : "bg-[#141926] font-universal hud-grid-bg hud-scanlines"
      }`}
    >
      <SpokeNav theme={theme} onThemeChange={setTheme} />

      <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 lg:p-5 overflow-visible md:overflow-y-auto lg:overflow-hidden relative z-10">

        {/* トップバー */}
        <div className="flex flex-col md:flex-row justify-between items-center bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-3 md:px-5 md:py-3.5 mb-4 gap-3 shadow-xl shrink-0">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-5 w-full md:w-auto text-center sm:text-left">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${isLaferrari ? "bg-red-500/15 border-red-400/40 text-amber-300" : "bg-cyan-500/15 border-cyan-400/40 text-cyan-300"}`}>01</span>
              <h1 className="text-lg lg:text-xl font-black tracking-wider text-[#f1f5f9] uppercase">
                カレンダー
              </h1>
            </div>
            <div className="text-xs text-[#cbd5e1] bg-[var(--hud-input)] px-3 py-1.5 hud-chamfer-sm border border-white/10 font-mono">
              現在時刻: <span suppressHydrationWarning className="text-amber-400 font-bold">{currentTime.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 md:gap-3 text-xs w-full md:w-auto font-mono">
            <div className="bg-[var(--hud-input)] border border-white/10 px-3 py-1.5 hud-chamfer-sm text-[#cbd5e1]">
              進捗差分: <span className={`font-bold ${summary && summary.delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {summary ? `${summary.delta > 0 ? "+" : ""}${summary.delta}%` : "同期中..."}
              </span>
            </div>
            <div className="bg-[var(--hud-input)] border border-cyan-500/30 px-3 py-1.5 hud-chamfer-sm text-[#cbd5e1]">
              完了タスク: <span className="text-cyan-400 font-bold">{completedMissionsCount}</span>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-5 overflow-visible lg:overflow-hidden">
          {/* 左サイドバー: 目標設定 ＆ 毎日の習慣（モバイルではカレンダーの下に表示） */}
          <div className="col-span-1 order-2 lg:order-1 flex flex-col gap-4 min-h-0 overflow-visible lg:overflow-y-auto scrollbar-thin">

            {/* 設定した目標パネル */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-4 shadow-lg">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-xs font-bold tracking-wider text-amber-400">🎯 設定した目標</h3>
                {isEditingGoals ? (
                  <button onClick={handleSaveGoal} className="text-[10px] text-emerald-400 hover:underline font-bold cursor-pointer">
                    保存
                  </button>
                ) : (
                  <button onClick={() => setIsEditingGoals(true)} className="text-[10px] text-[#9ca3af] hover:text-[#f1f5f9] underline cursor-pointer">
                    編集
                  </button>
                )}
              </div>
              <div className="text-xs">
                {isEditingGoals ? (
                  <input
                    type="text"
                    value={goals.monthly}
                    onChange={e => setGoals({ monthly: e.target.value })}
                    className="w-full bg-[var(--hud-input)] border border-white/15 p-2 hud-chamfer-sm text-[#f1f5f9] text-xs outline-none focus:border-amber-400"
                  />
                ) : (
                  <p className="text-[#f1f5f9] font-bold bg-[var(--hud-input)] p-2.5 hud-chamfer-sm border border-white/10 leading-relaxed">
                    {goals.monthly || "未設定"}
                  </p>
                )}
              </div>
            </div>

            {/* 毎日の習慣（ルーティン：モバイルでは固定高さを解除し余計な空白をなくす） */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-4 shadow-lg flex flex-col lg:flex-1 lg:min-h-[300px] lg:overflow-hidden">
              <h3 className="text-xs font-bold tracking-wider text-cyan-400 mb-3">🔁 毎日の習慣（日課）</h3>

              <form onSubmit={handleCreateRoutine} className="grid grid-cols-3 gap-2 mb-3 bg-[var(--hud-input)] p-2 hud-chamfer-sm border border-white/10">
                <input
                  type="text"
                  placeholder="習慣名..."
                  value={routineTitle}
                  onChange={e => setRoutineTitle(e.target.value)}
                  className="col-span-2 bg-black/35 border border-white/10 rounded px-2 py-1 text-xs text-[#f1f5f9] placeholder-[#9ca3af] outline-none focus:border-cyan-400"
                />
                <select
                  value={routineHour}
                  onChange={e => setRoutineHour(parseInt(e.target.value))}
                  className="bg-black/35 border border-white/10 rounded text-[10px] text-amber-400 px-1 outline-none"
                >
                  {Array.from({ length: 24 }).map((_, i) => (
                    <option key={i} value={i} className="bg-[#0f131d] text-[#f1f5f9]">{String(i).padStart(2, "0")}:00</option>
                  ))}
                </select>
                <button type="submit" className="col-span-3 w-full bg-cyan-600/25 border border-cyan-400/40 hover:bg-cyan-500 hover:text-[#0f131d] text-cyan-300 text-[10px] font-bold py-1.5 hud-chamfer-sm transition cursor-pointer">
                  + 習慣を追加
                </button>
              </form>

              <div className="lg:flex-1 lg:overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                {routines.map(routine => {
                  const isCurrentActive = currentHour === routine.target_hour;

                  return (
                    <div
                      key={routine.id}
                      className={`flex items-center justify-between p-2 border hud-chamfer-sm transition-all duration-300 ${
                        routine.is_completed_today
                          ? "bg-[var(--hud-input)] border-emerald-500/20 opacity-45"
                          : isCurrentActive
                          ? "bg-amber-950/35 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.28)] text-amber-300 font-bold"
                          : "bg-[var(--hud-input)] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          onClick={() => handleToggleRoutine(routine.id)}
                          className={`w-4 h-4 border flex items-center justify-center rounded text-[9px] transition-all cursor-pointer ${
                            routine.is_completed_today
                              ? "bg-emerald-500 border-emerald-400 text-[#0d0f14]"
                              : isCurrentActive
                              ? "border-amber-400 bg-amber-900/20 text-amber-300"
                              : "border-white/25 hover:border-cyan-400"
                          }`}
                        >
                          {routine.is_completed_today && "✓"}
                        </button>
                        <div className="min-w-0 flex-1 flex flex-col">
                          <span className="text-xs truncate text-[#f1f5f9]">{routine.title}</span>
                          <span className={`text-[9px] font-mono ${isCurrentActive ? "text-amber-300" : "text-[#9ca3af]"}`}>
                            時間: {String(routine.target_hour).padStart(2, "0")}:00
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${isCurrentActive ? "bg-amber-400 text-[#0d0f14]" : "bg-amber-950/35 text-amber-300 border border-amber-500/20"}`}>
                          <span>🔥</span>
                          <span>{routine.streak_days}日</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRoutine(routine.id);
                          }}
                          className="text-red-400 hover:text-red-300 text-xs p-1 hover:bg-red-500/15 rounded transition-all cursor-pointer"
                          title="削除"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 操作ボタン・表示切替 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-3 flex flex-col gap-2">
              <button onClick={() => openNewModal(formattedSelectedDate)} className={`w-full font-bold py-2 px-3 hud-chamfer-sm text-xs tracking-wider transition cursor-pointer text-[#f1f5f9] ${isLaferrari ? "bg-red-600 hover:bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.35)]" : "bg-cyan-600 hover:bg-cyan-500 shadow-[0_0_12px_rgba(34,211,238,0.35)]"}`}>
                + 予定・タスクを追加
              </button>
              <div className="grid grid-cols-3 gap-1.5 bg-[var(--hud-input)] p-1 hud-chamfer-sm border border-white/10">
                {[
                  { mode: "day" as const, label: "日" },
                  { mode: "week" as const, label: "週" },
                  { mode: "month" as const, label: "月" }
                ].map(item => (
                  <button key={item.mode} onClick={() => setViewMode(item.mode)} className={`py-1 hud-chamfer-sm text-xs font-bold transition cursor-pointer ${viewMode === item.mode ? (isLaferrari ? "bg-red-600/30 text-amber-300 border border-red-400/50" : "bg-cyan-500/25 text-cyan-300 border border-cyan-400/50") : "text-[#9ca3af] hover:text-[#f1f5f9]"}`}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 右メイングリッド（モバイルではサイドバーより先に表示） */}
          <div className="col-span-1 lg:col-span-3 order-1 lg:order-2 bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-3 sm:p-4 lg:p-5 shadow-xl flex flex-col lg:h-full min-h-0 overflow-hidden">

            {/* カレンダーヘッダーナビ */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-2 mb-3 border-b border-white/10 pb-2 shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => {
                  const d = new Date(selectedDate);
                  if (viewMode === "day") d.setDate(d.getDate() - 1);
                  if (viewMode === "week") d.setDate(d.getDate() - 7);
                  if (viewMode === "month") d.setMonth(d.getMonth() - 1);
                  setSelectedDate(d);
                }} className="px-2.5 py-1 bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm hover:border-cyan-400/50 text-xs transition cursor-pointer">◀</button>
                <h2 className="text-sm sm:text-base font-bold text-[#f1f5f9] select-none">
                  {selectedDate.getFullYear()}年 {selectedDate.getMonth() + 1}月
                  {viewMode === "day" && ` ${selectedDate.getDate()}日`}
                </h2>
                <button onClick={() => {
                  const d = new Date(selectedDate);
                  if (viewMode === "day") d.setDate(d.getDate() + 1);
                  if (viewMode === "week") d.setDate(d.getDate() + 7);
                  if (viewMode === "month") d.setMonth(d.getMonth() + 1);
                  setSelectedDate(d);
                }} className="px-2.5 py-1 bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm hover:border-cyan-400/50 text-xs transition cursor-pointer">▶</button>
              </div>
              <button onClick={() => setSelectedDate(new Date())} className="text-xs bg-[var(--hud-input)] border border-white/15 px-3 py-1 hud-chamfer-sm hover:border-cyan-400/50 text-[#cbd5e1] font-semibold transition cursor-pointer">今日</button>
            </div>

            {/* カレンダー表示エリア */}
            <div className={`flex-1 min-h-0 flex flex-col ${viewMode === "day" ? "overflow-y-auto scrollbar-thin" : "overflow-hidden"}`}>
              {loading ? (
                <div className="flex-1 flex items-center justify-center text-xs text-cyan-400/70 animate-pulse font-mono">データを読み込み中...</div>
              ) : viewMode === "day" ? (

                // --- 日ビュー ---
                <div className="w-full">
                  <div className="relative min-h-[1080px]">
                    {getDateKey(selectedDate) === getDateKey(new Date()) && (
                      <div className="absolute left-12 right-0 border-t-2 border-amber-400 z-10 flex items-center pointer-events-none transition-all duration-500" style={{ top: `${currentTimePosition}px` }}>
                        <span className="bg-amber-400 text-[#0d0f14] font-bold text-[8px] px-1.5 py-0.5 rounded-r transform -translate-y-1/2">現在時刻</span>
                      </div>
                    )}

                    {Array.from({ length: 24 }).map((_, hour) => {
                      const dayItems = getFilteredItems(formattedSelectedDate).filter(item => new Date(item.start_time).getHours() === hour);
                      const hourRoutines = routines.filter(r => r.target_hour === hour);
                      return (
                        <div key={hour} className="flex border-b border-white/5 h-[45px] group hover:bg-white/[0.03]" onClick={() => openNewModal(formattedSelectedDate, hour)}>
                          <div className="w-12 text-[10px] text-[#9ca3af] font-mono pt-1 select-none">{String(hour).padStart(2, "0")}:00</div>
                          <div className="flex-1 p-0.5 flex gap-1.5 overflow-x-auto">
                            {hourRoutines.map(r => (
                              <div key={`routine-${r.id}`} onClick={(e) => { e.stopPropagation(); }} className={`px-2 py-0.5 hud-chamfer-sm border text-xs flex justify-between items-center transition min-w-[130px] h-full ${r.is_completed_today ? "bg-[var(--hud-input)] border-white/5 opacity-45" : "bg-emerald-950/35 border-emerald-500/35 text-emerald-300"}`}>
                                <span className={r.is_completed_today ? "line-through text-[#9ca3af] truncate" : "truncate"}>🔁 {r.title}</span>
                                <button onClick={(e) => { e.stopPropagation(); handleToggleRoutine(r.id); }} className="w-3.5 h-3.5 border border-current flex items-center justify-center rounded text-[8px] hover:bg-white/10 flex-shrink-0">{r.is_completed_today ? "✓" : ""}</button>
                              </div>
                            ))}
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`px-2 py-0.5 hud-chamfer-sm border text-xs flex justify-between items-center cursor-pointer transition min-w-[130px] h-full ${item.is_completed ? "bg-[var(--hud-input)] border-white/5 opacity-45" : item.type === "event" ? "bg-amber-950/35 border-amber-500/35 text-amber-300" : "bg-cyan-950/35 border-cyan-500/35 text-cyan-300"}`}>
                                <span className={item.is_completed ? "line-through text-[#9ca3af]" : "truncate"}>{item.title}</span>
                                <button onClick={(e) => toggleComplete(item.id, e)} className="w-3.5 h-3.5 border border-current flex items-center justify-center rounded text-[8px] hover:bg-white/10 flex-shrink-0">{item.is_completed ? "✓" : ""}</button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : viewMode === "week" ? (

                // --- 週ビュー（枠内フル活用） ---
                <div className="w-full flex-1 min-h-0 flex flex-col">
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2 flex-1 h-full min-h-[460px] lg:min-h-0">
                    {weekDays.map((day, i) => {
                      const dateStr = getDateKey(day); const isToday = dateStr === getDateKey(new Date());
                      const isHoliday = !!holidays[dateStr]; const dayItems = getFilteredItems(dateStr);

                      return (
                        <div
                          key={i}
                          onClick={() => openNewModal(dateStr)}
                          className={`bg-[var(--hud-input)] border rounded-lg p-1.5 sm:p-2.5 flex flex-col h-full min-h-[360px] lg:min-h-0 cursor-pointer transition hover:border-white/25 ${isToday ? (isLaferrari ? "border-red-400/70 bg-red-950/15" : "border-cyan-400/70 bg-cyan-950/15") : "border-white/10"}`}
                        >
                          <div className="text-center border-b border-white/10 pb-1.5 mb-2 flex flex-col items-center shrink-0">
                            <span className={`text-[10px] sm:text-xs font-bold ${i === 0 || isHoliday ? "text-red-400" : i === 6 ? "text-cyan-400" : "text-[#9ca3af]"}`}>
                              {["日", "月", "火", "水", "木", "金", "土"][i]}
                            </span>
                            <span className={`text-sm sm:text-base font-black ${isToday ? "text-amber-400" : "text-[#f1f5f9]"}`}>{day.getDate()}</span>
                            {isHoliday && <span className="text-[7px] sm:text-[9px] text-red-400 font-bold truncate w-full">{holidays[dateStr]}</span>}
                          </div>
                          <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-0.5 scrollbar-thin">
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`p-1.5 sm:p-2 rounded border text-[10px] sm:text-xs flex flex-col gap-0.5 cursor-pointer transition ${item.is_completed ? "bg-black/30 border-white/5 opacity-40" : item.type === "event" ? "bg-amber-950/35 border-amber-500/30 text-amber-300" : "bg-cyan-950/35 border-cyan-500/30 text-cyan-300"}`}>
                                <div className="flex justify-between items-start gap-1">
                                  <span className={`truncate flex-1 ${item.is_completed ? "line-through text-[#9ca3af]" : "font-bold text-[#f1f5f9]"}`}>{item.title}</span>
                                  <button onClick={(e) => toggleComplete(item.id, e)} className="w-3.5 h-3.5 border border-current flex items-center justify-center rounded text-[8px] flex-shrink-0">{item.is_completed ? "✓" : ""}</button>
                                </div>
                                <span className="text-[9px] text-[#9ca3af] font-mono">{new Date(item.start_time).getHours()}:00</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (

                // --- 月ビュー（枠内フル活用・日〜土 7列） ---
                <div className="w-full flex-1 min-h-0 flex flex-col">
                  <div className="flex-1 h-full min-h-[480px] lg:min-h-0 flex flex-col gap-1 sm:gap-1.5 w-full">
                    {/* 曜日ヘッダー: 日, 月, 火, 水, 木, 金, 土 */}
                    <div className="grid grid-cols-7 text-center text-[10px] sm:text-xs font-bold text-[#9ca3af] border-b border-white/10 pb-1.5 shrink-0">
                      {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
                        <div key={i} className={i === 0 ? "text-red-400" : i === 6 ? "text-cyan-400" : ""}>{d}</div>
                      ))}
                    </div>
                    {/* 各週のレンダー（縦幅いっぱいに均等配分） */}
                    <div className="flex-1 min-h-0 flex flex-col gap-1 sm:gap-1.5">
                      {monthWeeks.map((week, wi) => (
                        <div key={wi} className="grid grid-cols-7 gap-1 sm:gap-1.5 flex-1 min-h-[70px] lg:min-h-0">
                          {week.map((day, di) => {
                            const dateStr = getDateKey(day);
                            const isCurrentMonth = day.getMonth() === selectedDate.getMonth();
                            const isToday = dateStr === getDateKey(new Date());
                            const isHoliday = !!holidays[dateStr];
                            const dayItems = getFilteredItems(dateStr);

                            return (
                              <div
                                key={di}
                                onClick={() => openNewModal(dateStr)}
                                className={`bg-[var(--hud-input)] border rounded-md sm:rounded-lg p-1 sm:p-2 flex flex-col justify-between h-full min-h-0 overflow-hidden cursor-pointer transition hover:border-white/25 ${isToday ? (isLaferrari ? "border-red-400/75 bg-red-950/15" : "border-cyan-400/75 bg-cyan-950/15") : "border-white/10"} ${!isCurrentMonth ? "opacity-30" : ""}`}
                              >
                                <div className="flex justify-between items-center px-0.5 shrink-0">
                                  <span className={`text-[10px] sm:text-xs font-bold ${isToday ? "text-amber-400" : !isCurrentMonth ? "text-[#9ca3af]" : di === 0 || isHoliday ? "text-red-400" : di === 6 ? "text-cyan-400" : "text-[#cbd5e1]"}`}>
                                    {day.getDate()}
                                  </span>
                                  {isHoliday && isCurrentMonth && (
                                    <span className="text-[7px] sm:text-[9px] text-red-400 font-bold truncate max-w-[36px] sm:max-w-[70px]">
                                      {holidays[dateStr]}
                                    </span>
                                  )}
                                </div>
                                <div className="flex-1 min-h-0 overflow-y-auto space-y-1 mt-1 scrollbar-thin">
                                  {dayItems.slice(0, 3).map(item => (
                                    <div
                                      key={item.id}
                                      onClick={(e) => { e.stopPropagation(); openEditModal(item); }}
                                      className={`text-[8px] sm:text-[10px] px-1 sm:px-1.5 py-0.5 rounded border truncate ${item.is_completed ? "bg-black/30 border-white/5 text-[#9ca3af] line-through" : item.type === "event" ? "bg-amber-950/35 border-amber-500/30 text-amber-300" : "bg-cyan-950/35 border-cyan-500/30 text-cyan-300"}`}
                                    >
                                      {item.title}
                                    </div>
                                  ))}
                                  {dayItems.length > 3 && (
                                    <div className="text-[8px] sm:text-[9px] text-[#9ca3af] text-center font-sans">
                                      +{dayItems.length - 3}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 予定追加・編集モーダル */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-[var(--hud-panel-solid)] border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer w-full max-w-md p-5 sm:p-6 shadow-2xl">
              <h3 className="text-sm font-bold text-amber-400 mb-4">
                {editingItemId ? "予定の編集" : "新しい予定の追加"}
              </h3>
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-[#9ca3af] mb-1">分類</label>
                  <div className="grid grid-cols-2 gap-2 bg-[var(--hud-input)] p-1 hud-chamfer-sm border border-white/10">
                    <button onClick={() => setFormData({...formData, type: "event"})} className={`py-1.5 hud-chamfer-sm font-bold transition cursor-pointer ${formData.type === "event" ? "bg-amber-500 text-[#0d0f14]" : "text-[#9ca3af]"}`}>イベント</button>
                    <button onClick={() => setFormData({...formData, type: "task"})} className={`py-1.5 hud-chamfer-sm font-bold transition cursor-pointer ${formData.type === "task" ? "bg-cyan-500 text-[#0f131d]" : "text-[#9ca3af]"}`}>タスク</button>
                  </div>
                </div>
                <div>
                  <label className="block text-[#9ca3af] mb-1">タイトル</label>
                  <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="予定のタイトルを入力..." className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-2 text-[#f1f5f9] placeholder-[#9ca3af] outline-none focus:border-cyan-400" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[#9ca3af] mb-1">日付</label>
                    <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-1.5 text-[#f1f5f9] outline-none text-[10px]" />
                  </div>
                  <div>
                    <label className="block text-[#9ca3af] mb-1">開始時刻</label>
                    <select value={formData.hour} onChange={e => setFormData({...formData, hour: parseInt(e.target.value)})} className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-1.5 text-[#f1f5f9] outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i} className="bg-[#0f131d]">{i}:00</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#9ca3af] mb-1">終了時刻</label>
                    <select value={formData.endHour} onChange={e => setFormData({...formData, endHour: parseInt(e.target.value)})} className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-1.5 text-[#f1f5f9] outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i} className="bg-[#0f131d]">{i}:00</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[#9ca3af] mb-1">繰り返し</label>
                  <select value={formData.repeat} onChange={e => setFormData({...formData, repeat: e.target.value})} className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-2 text-[#f1f5f9] outline-none">
                    <option value="none" className="bg-[#0f131d]">繰り返さない</option>
                    <option value="daily" className="bg-[#0f131d]">毎日</option>
                    <option value="weekly" className="bg-[#0f131d]">毎週</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#9ca3af] mb-1">詳細メモ</label>
                  <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="詳細やメモ..." className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm p-2 text-[#f1f5f9] placeholder-[#9ca3af] outline-none h-16 resize-none" />
                </div>
              </div>

              <div className="flex gap-2 mt-5 text-xs font-bold">
                {editingItemId && (
                  <button onClick={deleteItem} className="bg-red-950/60 border border-red-500/60 text-red-300 hover:bg-red-500 hover:text-[#0d0f14] py-2 px-3 hud-chamfer-sm transition cursor-pointer">削除</button>
                )}
                <div className="flex-1"></div>
                <button onClick={() => setIsModalOpen(false)} className="bg-[var(--hud-input)] border border-white/15 hover:bg-white/5 text-[#cbd5e1] py-2 px-3 hud-chamfer-sm transition cursor-pointer">キャンセル</button>
                <button onClick={saveItem} className={`py-2 px-5 hud-chamfer-sm transition text-[#f1f5f9] cursor-pointer ${formData.type === "event" ? "bg-amber-600 hover:bg-amber-500" : "bg-cyan-600 hover:bg-cyan-500"}`}>保存</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}