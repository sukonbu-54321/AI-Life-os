// frontend/app/calendar/page.tsx
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { calendarService, CalendarEvent, Routine } from "@/services/calendar_post";
import { postVisionData } from "@/services/vision_post";

export default function CalendarPage() {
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
    monthly: "資格取得・プログラミング学習の継続"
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

      let savedBase = 54000;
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
    return (currentTime.getHours() * 50) + (currentTime.getMinutes() * (50 / 60));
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

  const getFilteredItems = useCallback((dateStr: string) => {
    return events.filter(item => {
      const itemDate = new Date(item.start_time).toLocaleDateString("sv-SE");
      if (item.repeat === "daily") return true;
      if (item.repeat === "weekly") return new Date(item.start_time).getDay() === new Date(dateStr).getDay();
      return itemDate === dateStr;
    });
  }, [events]);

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
    <div suppressHydrationWarning className="min-h-screen bg-[#0d0e12] text-gray-100 font-mono flex">
      <div className="flex-1 flex flex-col p-3 sm:p-4 lg:p-6 overflow-y-auto lg:overflow-hidden lg:h-screen lg:max-h-screen">
        
        {/* トップバー */}
        <div className="flex flex-col md:flex-row justify-between items-center bg-[#14161d] border border-gray-800 rounded-xl p-3 md:px-6 md:py-4 mb-4 gap-3 shadow-xl shrink-0">
          <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-6 w-full md:w-auto text-center sm:text-left">
            <h1 className="text-lg lg:text-xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-500 uppercase">
              カレンダー
            </h1>
            <div className="text-xs text-gray-400 bg-gray-900 px-3 py-1.5 rounded-md border border-gray-800">
              現在時刻: <span suppressHydrationWarning className="text-orange-400 font-bold">{currentTime.toLocaleTimeString()}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 md:gap-4 text-xs w-full md:w-auto">
            <div className="bg-[#181a24] border border-gray-800 px-3 py-1.5 rounded-lg">
              進捗差分: <span className={`font-bold ${summary && summary.delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {summary ? `${summary.delta >= 0 ? "+" : ""}${summary.delta}%` : "同期中..."}
              </span>
            </div>
            <div className="bg-[#181a24] border border-orange-500/20 px-3 py-1.5 rounded-lg">
              完了タスク: <span className="text-orange-400 font-bold">{completedMissionsCount}</span>
            </div>
            <Link href="/" className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-semibold transition-all">
              ← トップ画面へ戻る
            </Link>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-6 overflow-visible lg:overflow-hidden">
          {/* 左サイドバー: 目標設定 ＆ 毎日の習慣 */}
          <div className="col-span-1 flex flex-col gap-4 lg:gap-6 min-h-0 overflow-visible lg:overflow-y-auto">
            
            {/* 設定した目標パネル */}
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-4 shadow-lg">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-xs font-bold tracking-wider text-orange-400">🎯 設定した目標</h3>
                {isEditingGoals ? (
                  <button onClick={handleSaveGoal} className="text-[10px] text-orange-400 hover:underline font-bold">
                    保存
                  </button>
                ) : (
                  <button onClick={() => setIsEditingGoals(true)} className="text-[10px] text-gray-500 hover:text-white underline">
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
                    className="w-full bg-gray-900 border border-gray-700 p-2 rounded text-white text-xs outline-none focus:border-orange-500"
                  />
                ) : (
                  <p className="text-gray-300 font-bold bg-gray-900/50 p-2.5 rounded border border-gray-800/60 leading-relaxed">
                    {goals.monthly}
                  </p>
                )}
              </div>
            </div>

            {/* 毎日の習慣（ルーティン） */}
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-4 shadow-lg flex flex-col flex-1 min-h-[300px] overflow-hidden">
              <h3 className="text-xs font-bold tracking-wider text-orange-400 mb-3">🔁 毎日の習慣（日課）</h3>
              
              <form onSubmit={handleCreateRoutine} className="grid grid-cols-3 gap-2 mb-3 bg-gray-900 p-2 rounded-lg border border-gray-800">
                <input
                  type="text"
                  placeholder="習慣名..."
                  value={routineTitle}
                  onChange={e => setRoutineTitle(e.target.value)}
                  className="col-span-2 bg-neutral-950 border border-gray-800 rounded px-2 py-1 text-xs text-white outline-none focus:border-orange-500/40"
                />
                <select
                  value={routineHour}
                  onChange={e => setRoutineHour(parseInt(e.target.value))}
                  className="bg-neutral-950 border border-gray-800 rounded text-[10px] text-orange-400 px-1 outline-none"
                >
                  {Array.from({ length: 24 }).map((_, i) => (
                    <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>
                  ))}
                </select>
                <button type="submit" className="col-span-3 w-full bg-orange-600/20 border border-orange-500/30 hover:bg-orange-500 hover:text-black text-[10px] font-bold py-1 rounded transition">
                  + 習慣を追加
                </button>
              </form>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {routines.map(routine => {
                  const isCurrentActive = currentHour === routine.target_hour;

                  return (
                    <div
                      key={routine.id}
                      className={`flex items-center justify-between p-2 border rounded-lg transition-all duration-300 ${
                        routine.is_completed_today
                          ? "bg-gray-950 border-gray-900 opacity-30"
                          : isCurrentActive
                          ? "bg-orange-950/40 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.3)] text-orange-300 font-bold"
                          : "bg-gray-900/40 border-gray-800/80 hover:border-gray-700"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          onClick={() => handleToggleRoutine(routine.id)}
                          className={`w-4 h-4 border flex items-center justify-center rounded text-[9px] transition-all ${
                            routine.is_completed_today 
                              ? "bg-orange-500 border-orange-500 text-black" 
                              : isCurrentActive
                              ? "border-orange-400 bg-orange-900/20 text-orange-400"
                              : "border-gray-700 hover:border-orange-500/40"
                          }`}
                        >
                          {routine.is_completed_today && "✓"}
                        </button>
                        <div className="min-w-0 flex-1 flex flex-col">
                          <span className="text-xs truncate">{routine.title}</span>
                          <span className={`text-[9px] ${isCurrentActive ? "text-orange-400" : "text-gray-500"}`}>
                            時間: {String(routine.target_hour).padStart(2, "0")}:00
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${isCurrentActive ? "bg-orange-500 text-black" : "bg-orange-950/30 text-orange-400 border border-orange-500/10"}`}>
                          <span>🔥</span>
                          <span>{routine.streak_days}日</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRoutine(routine.id);
                          }}
                          className="text-red-400 hover:text-red-300 text-xs p-1 hover:bg-red-500/10 rounded transition-all"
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
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-3 flex flex-col gap-2">
              <button onClick={() => openNewModal(formattedSelectedDate)} className="w-full bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold py-2 px-3 rounded-lg text-xs tracking-wider transition">
                + 予定・タスクを追加
              </button>
              <div className="grid grid-cols-3 gap-1.5 bg-gray-900 p-1 rounded-lg border border-gray-800">
                {[
                  { mode: "day" as const, label: "日" },
                  { mode: "week" as const, label: "週" },
                  { mode: "month" as const, label: "月" }
                ].map(item => (
                  <button key={item.mode} onClick={() => setViewMode(item.mode)} className={`py-1 rounded-md text-xs font-bold transition ${viewMode === item.mode ? "bg-orange-500/20 text-orange-400 border border-orange-500/30" : "text-gray-400 hover:text-white"}`}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 右メイングリッド */}
          <div className="col-span-1 lg:col-span-3 bg-[#14161d] border border-gray-800 rounded-xl p-3 sm:p-4 lg:p-6 shadow-xl flex flex-col h-full min-h-0 overflow-hidden">
            
            {/* カレンダーヘッダーナビ */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-2 mb-3 border-b border-gray-800 pb-2 shrink-0">
              <div className="flex items-center gap-3">
                <button onClick={() => {
                  const d = new Date(selectedDate);
                  if (viewMode === "day") d.setDate(d.getDate() - 1);
                  if (viewMode === "week") d.setDate(d.getDate() - 7);
                  if (viewMode === "month") d.setMonth(d.getMonth() - 1);
                  setSelectedDate(d);
                }} className="px-2.5 py-1 bg-gray-900 border border-gray-800 rounded-lg hover:bg-gray-800 text-xs transition">◀</button>
                <h2 className="text-sm sm:text-base font-bold text-white select-none">
                  {selectedDate.getFullYear()}年 {selectedDate.getMonth() + 1}月
                  {viewMode === "day" && ` ${selectedDate.getDate()}日`}
                </h2>
                <button onClick={() => {
                  const d = new Date(selectedDate);
                  if (viewMode === "day") d.setDate(d.getDate() + 1);
                  if (viewMode === "week") d.setDate(d.getDate() + 7);
                  if (viewMode === "month") d.setMonth(d.getMonth() + 1);
                  setSelectedDate(d);
                }} className="px-2.5 py-1 bg-gray-900 border border-gray-800 rounded-lg hover:bg-gray-800 text-xs transition">▶</button>
              </div>
              <button onClick={() => setSelectedDate(new Date())} className="text-xs bg-gray-900 border border-gray-800 px-3 py-1 rounded-lg hover:bg-gray-800 text-gray-400 font-semibold transition">今日</button>
            </div>

            {/* カレンダー表示エリア */}
            <div className={`flex-1 min-h-0 flex flex-col ${viewMode === "day" ? "overflow-y-auto" : "overflow-hidden"}`}>
              {loading ? (
                <div className="flex-1 flex items-center justify-center text-xs text-orange-500/50 animate-pulse">データを読み込み中...</div>
              ) : viewMode === "day" ? (
                
                // --- 日ビュー ---
                <div className="w-full">
                  <div className="relative min-h-[1000px]">
                    {getDateKey(selectedDate) === getDateKey(new Date()) && (
                      <div className="absolute left-12 right-0 border-t-2 border-orange-500 z-10 flex items-center pointer-events-none transition-all duration-500" style={{ top: `${currentTimePosition}px` }}>
                        <span className="bg-orange-500 text-black font-bold text-[8px] px-1 py-0.5 rounded-r transform -translate-y-1/2">現在時刻</span>
                      </div>
                    )}

                    {Array.from({ length: 24 }).map((_, hour) => {
                      const dayItems = getFilteredItems(formattedSelectedDate).filter(item => new Date(item.start_time).getHours() === hour);
                      const hourRoutines = routines.filter(r => r.target_hour === hour);
                      return (
                        <div key={hour} className="flex border-b border-gray-800/30 h-[45px] group hover:bg-gray-900/10" onClick={() => openNewModal(formattedSelectedDate, hour)}>
                          <div className="w-12 text-[10px] text-gray-600 font-mono pt-1 select-none">{String(hour).padStart(2, "0")}:00</div>
                          <div className="flex-1 p-0.5 flex gap-1.5 overflow-x-auto">
                            {hourRoutines.map(r => (
                              <div key={`routine-${r.id}`} onClick={(e) => { e.stopPropagation(); }} className={`px-2 py-0.5 rounded-lg border text-xs flex justify-between items-center transition min-w-[130px] h-full ${r.is_completed_today ? "bg-gray-950 border-gray-900 opacity-40" : "bg-purple-950/40 border-purple-500/30 text-purple-300"}`}>
                                <span className={r.is_completed_today ? "line-through text-gray-600 truncate" : "truncate"}>🔁 {r.title}</span>
                                <button onClick={(e) => { e.stopPropagation(); handleToggleRoutine(r.id); }} className="w-3.5 h-3.5 border border-current flex items-center justify-center rounded text-[8px] hover:bg-white/10 flex-shrink-0">{r.is_completed_today ? "✓" : ""}</button>
                              </div>
                            ))}
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`px-2 py-0.5 rounded-lg border text-xs flex justify-between items-center cursor-pointer transition min-w-[130px] h-full ${item.is_completed ? "bg-gray-950 border-gray-900 opacity-40" : item.type === "event" ? "bg-orange-950/40 border-orange-500/30 text-orange-300" : "bg-blue-950/40 border-blue-500/30 text-blue-300"}`}>
                                <span className={item.is_completed ? "line-through text-gray-600" : "truncate"}>{item.title}</span>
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
                          className={`bg-[#181a24] border rounded-lg p-1.5 sm:p-2.5 flex flex-col h-full min-h-[360px] lg:min-h-0 cursor-pointer transition hover:border-gray-700 ${isToday ? "border-orange-500 bg-orange-950/5" : "border-gray-800"}`}
                        >
                          <div className="text-center border-b border-gray-800 pb-1.5 mb-2 flex flex-col items-center shrink-0">
                            <span className={`text-[10px] sm:text-xs font-bold ${i === 0 || isHoliday ? "text-red-400" : i === 6 ? "text-blue-400" : "text-gray-500"}`}>
                              {["日", "月", "火", "水", "木", "金", "土"][i]}
                            </span>
                            <span className={`text-sm sm:text-base font-black ${isToday ? "text-orange-400" : "text-white"}`}>{day.getDate()}</span>
                            {isHoliday && <span className="text-[7px] sm:text-[9px] text-red-500 font-bold truncate w-full">{holidays[dateStr]}</span>}
                          </div>
                          <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-0.5">
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`p-1.5 sm:p-2 rounded-md border text-[10px] sm:text-xs flex flex-col gap-0.5 cursor-pointer transition ${item.is_completed ? "bg-gray-950 border-gray-900 opacity-30" : item.type === "event" ? "bg-orange-950/40 border-orange-500/20 text-orange-300" : "bg-blue-950/40 border-blue-500/20 text-blue-300"}`}>
                                <div className="flex justify-between items-start gap-1">
                                  <span className={`truncate flex-1 ${item.is_completed ? "line-through text-gray-600" : "font-bold text-gray-200"}`}>{item.title}</span>
                                  <button onClick={(e) => toggleComplete(item.id, e)} className="w-3.5 h-3.5 border border-current flex items-center justify-center rounded text-[8px] flex-shrink-0">{item.is_completed ? "✓" : ""}</button>
                                </div>
                                <span className="text-[9px] text-gray-500">{new Date(item.start_time).getHours()}:00</span>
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
                    <div className="grid grid-cols-7 text-center text-[10px] sm:text-xs font-bold text-gray-400 border-b border-gray-800 pb-1.5 shrink-0">
                      {["日", "月", "火", "水", "木", "金", "土"].map((d, i) => (
                        <div key={i} className={i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : ""}>{d}</div>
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
                                className={`bg-[#181a24] border rounded-md sm:rounded-lg p-1 sm:p-2 flex flex-col justify-between h-full min-h-0 overflow-hidden cursor-pointer transition hover:border-gray-700 ${isToday ? "border-orange-500 bg-orange-950/10" : "border-gray-900/80"} ${!isCurrentMonth ? "opacity-25" : ""}`}
                              >
                                <div className="flex justify-between items-center px-0.5 shrink-0">
                                  <span className={`text-[10px] sm:text-xs font-bold ${isToday ? "text-orange-400" : !isCurrentMonth ? "text-gray-700" : di === 0 || isHoliday ? "text-red-400" : di === 6 ? "text-blue-400" : "text-gray-300"}`}>
                                    {day.getDate()}
                                  </span>
                                  {isHoliday && isCurrentMonth && (
                                    <span className="text-[7px] sm:text-[9px] text-red-400 font-bold truncate max-w-[36px] sm:max-w-[70px]">
                                      {holidays[dateStr]}
                                    </span>
                                  )}
                                </div>
                                <div className="flex-1 min-h-0 overflow-y-auto space-y-1 mt-1">
                                  {dayItems.slice(0, 3).map(item => (
                                    <div 
                                      key={item.id} 
                                      onClick={(e) => { e.stopPropagation(); openEditModal(item); }} 
                                      className={`text-[8px] sm:text-[10px] px-1 sm:px-1.5 py-0.5 rounded border truncate ${item.is_completed ? "bg-gray-950 border-gray-900 text-gray-600 line-through" : item.type === "event" ? "bg-orange-950/40 border-orange-500/20 text-orange-300" : "bg-blue-950/40 border-blue-500/20 text-blue-300"}`}
                                    >
                                      {item.title}
                                    </div>
                                  ))}
                                  {dayItems.length > 3 && (
                                    <div className="text-[8px] sm:text-[9px] text-gray-500 text-center font-sans">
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
            <div className="bg-[#14161d] border-2 border-orange-500/40 rounded-2xl w-full max-w-md p-5 sm:p-6 shadow-2xl">
              <h3 className="text-sm font-bold text-orange-400 mb-4">
                {editingItemId ? "予定の編集" : "新しい予定の追加"}
              </h3>
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-gray-400 mb-1">分類</label>
                  <div className="grid grid-cols-2 gap-2 bg-gray-900 p-1 rounded-lg border border-gray-800">
                    <button onClick={() => setFormData({...formData, type: "event"})} className={`py-1.5 rounded-md font-bold transition ${formData.type === "event" ? "bg-orange-500 text-white" : "text-gray-400"}`}>イベント</button>
                    <button onClick={() => setFormData({...formData, type: "task"})} className={`py-1.5 rounded-md font-bold transition ${formData.type === "task" ? "bg-blue-500 text-white" : "text-gray-400"}`}>タスク</button>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">タイトル</label>
                  <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="予定のタイトルを入力..." className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none focus:border-orange-500/50" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1">日付</label>
                    <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-1.5 text-white outline-none text-[10px]" />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">開始時刻</label>
                    <select value={formData.hour} onChange={e => setFormData({...formData, hour: parseInt(e.target.value)})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-1.5 text-white outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i}>{i}:00</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">終了時刻</label>
                    <select value={formData.endHour} onChange={e => setFormData({...formData, endHour: parseInt(e.target.value)})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-1.5 text-white outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i}>{i}:00</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">繰り返し</label>
                  <select value={formData.repeat} onChange={e => setFormData({...formData, repeat: e.target.value})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none">
                    <option value="none">繰り返さない</option>
                    <option value="daily">毎日</option>
                    <option value="weekly">毎週</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">詳細メモ</label>
                  <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="詳細やメモ..." className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none h-16 resize-none" />
                </div>
              </div>
              
              <div className="flex gap-2 mt-5 text-xs font-bold">
                {editingItemId && (
                  <button onClick={deleteItem} className="bg-red-950/60 border border-red-500 text-red-400 hover:bg-red-500 hover:text-black py-2 px-3 rounded-lg transition">削除</button>
                )}
                <div className="flex-1"></div>
                <button onClick={() => setIsModalOpen(false)} className="bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-400 py-2 px-3 rounded-lg transition">キャンセル</button>
                <button onClick={saveItem} className={`py-2 px-5 rounded-lg transition text-white ${formData.type === "event" ? "bg-orange-600 hover:bg-orange-500" : "bg-blue-600 hover:bg-blue-500"}`}>保存</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}