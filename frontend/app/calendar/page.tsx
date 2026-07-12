// frontend/app/calendar/page.tsx
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { calendarService, CalendarEvent, Routine } from "@/services/calendar_post";

export default function CalendarPage() {
  // --- 状態管理 ---
  const [selectedDate, setSelectedDate] = useState(new Date()); 
  const [viewMode, setViewMode] = useState<"day" | "week" | "month">("week");
  const [currentTime, setCurrentTime] = useState(new Date()); // 🌟毎秒脈動クロック
  const [holidays, setHolidays] = useState<Record<string, string>>({});
  
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  
  // ルーティンフォーム用
  const [routineTitle, setRoutineTitle] = useState("");
  const [routineHour, setRoutineHour] = useState(9);

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<{ delta: number; completed_tasks: number } | null>(null);

  // カレンダーフォーム・目標用ステート（既存UI維持）
  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [goals, setGoals] = useState({
    monthly: "ITパスポート・プログラミング基礎習得",
    weekly: "FastAPIによるAPI構築とNext.js統合の完了"
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    type: "event" as "event" | "task", title: "", date: "", hour: 9, endHour: 10, repeat: "none", description: ""
  });

  // --- 1. 定期タイマー（1分ごとに更新してパフォーマンス改善） ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // 24:00 (日付変更) を検知して自動リセット
  const currentDateStr = currentTime.toDateString();
  const lastDateRef = useRef(currentDateStr);

  // 現在の「時（Hour）」をリアルタイムに抽出
  const currentHour = useMemo(() => currentTime.getHours(), [currentTime]);

  // --- 2. 一方向データ循環同期 ---
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      // 表示している月の1日前後を取得範囲とする
      const sd = new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1, 1).toISOString();
      const ed = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 2, 0).toISOString();

      let savedBase = 54000;
      if (typeof window !== 'undefined') {
        const localBase = localStorage.getItem('my_life_os_base_defense');
        if (localBase) {
          savedBase = Number(localBase);
        }
      }

      const [fetchedEvents, fetchedRoutines, summaryRes] = await Promise.all([
        calendarService.getEvents(sd, ed),
        calendarService.getRoutines(),
        fetch(`http://127.0.0.1:8000/api/v1/summary?base_defense_balance=${savedBase}`)
          .then((res) => res.ok ? res.json() : { success: false, data: null })
          .catch((e) => {
            console.warn("サマリー同期失敗", e);
            return { success: false, data: null };
          })
      ]);

      setEvents(fetchedEvents);
      setRoutines(fetchedRoutines);
      if (summaryRes.success) setSummary(summaryRes.data);
    } catch (error) {
      console.error("母艦同期エラー:", error);
      alert("データの同期に失敗しました: " + (error as Error).message);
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

  // Mission完了カウントの算出（ENGAGE NEW MISSIONで追加された項目＝イベントにチェックが入っているもの）
  const completedMissionsCount = useMemo(() => {
    return events.filter(e => e.is_completed).length;
  }, [events]);

  // --- 3. 現在時刻の横線位置計算（Dayビュー用） ---
  const currentTimePosition = useMemo(() => {
    return (currentTime.getHours() * 50) + (currentTime.getMinutes() * (50 / 60));
  }, [currentTime]);

  // 日付・週・月計算のロジック群
  const formattedSelectedDate = useMemo(() => {
    return `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
  }, [selectedDate]);

  const getDateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const weekDays = useMemo(() => {
    const current = new Date(selectedDate);
    const day = current.getDay();
    const diff = current.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(current.setDate(diff));
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday); d.setDate(monday.getDate() + i); return d;
    });
  }, [selectedDate]);

  const monthWeeks = useMemo(() => {
    const year = selectedDate.getFullYear(); const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1); const lastDay = new Date(year, month + 1, 0);
    const startDiff = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    const startDate = new Date(firstDay); startDate.setDate(firstDay.getDate() - startDiff);
    const weeks = []; const current = new Date(startDate);
    while (current <= lastDay || current.getDay() !== 1) {
      const week = []; for (let i = 0; i < 7; i++) { week.push(new Date(current)); current.setDate(current.getDate() + 1); }
      weeks.push(week); if (current > lastDay && current.getDay() === 1) break;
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

  // --- 4. アクションハンドラー ---
  const handleCreateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    try {
      // 拡張したサービス層を叩き、target_hour付きでコミット
      await fetch("http://127.0.0.1:8002/api/v1/calendar/routines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: routineTitle, target_hour: routineHour, is_completed_today: false, streak_days: 0 })
      });
      setRoutineTitle("");
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("ルーティンの登録に失敗しました: " + (e as Error).message);
    }
  };

  const handleToggleRoutine = async (id: number) => {
    try {
      await calendarService.toggleRoutine(id);
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("ステータス更新に失敗しました: " + (e as Error).message);
    }
  };

  const handleDeleteRoutine = async (id: number) => {
    if (!window.confirm("このルーティンを削除しますか？")) return;
    try {
      await calendarService.deleteRoutine(id);
      await fetchAllData();
    } catch (e) {
      console.error(e);
      alert("ルーティンの削除に失敗しました: " + (e as Error).message);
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
    } catch (e) { alert("作戦の保存に失敗しました: " + (e as Error).message); }
  };

  const toggleComplete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try { await calendarService.toggleStatus(id); await fetchAllData(); } catch (error) { console.error(error); alert("完了ステータスの変更に失敗しました: " + (error as Error).message); }
  };

  const deleteItem = async () => {
    if (!editingItemId || !confirm("この作戦予定を排除しますか？")) return;
    try { await calendarService.deleteEvent(editingItemId); setIsModalOpen(false); await fetchAllData(); } catch (e) { console.error(e); alert("作戦の削除に失敗しました: " + (e as Error).message); }
  };

  return (
    <div suppressHydrationWarning className="min-h-screen bg-[#0d0e12] text-gray-100 font-mono flex">
      <div className="flex-1 flex flex-col p-4 lg:p-6 overflow-y-auto lg:overflow-hidden lg:max-h-screen">
        
        {/* HUDトップバー */}
        <div className="flex flex-col md:flex-row justify-between items-center bg-[#14161d] border border-gray-800 rounded-xl p-4 md:px-6 md:py-4 mb-6 gap-4 shadow-xl">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full md:w-auto text-center sm:text-left">
            <h1 className="text-lg lg:text-xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-500 uppercase">
              CHRONOS CALENDAR HUB
            </h1>
            <div className="text-xs text-gray-400 bg-gray-900 px-3 py-1.5 rounded-md border border-gray-800">
              SYSTEM_TIME: <span suppressHydrationWarning className="text-orange-400 font-bold">{currentTime.toLocaleTimeString()}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 md:gap-4 text-xs w-full md:w-auto">
            <div className="bg-[#181a24] border border-gray-800 px-4 py-2 rounded-lg">
              DELTA: <span className={`font-bold ${summary && summary.delta >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {summary ? `${summary.delta >= 0 ? "+" : ""}${summary.delta}%` : "SYNC..."}
              </span>
            </div>
            <div className="bg-[#181a24] border border-orange-500/20 px-4 py-2 rounded-lg">
              COMPLETED: <span className="text-orange-400 font-bold">{completedMissionsCount}</span>
            </div>
            <Link href="/" className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold transition-all">
              ← ダッシュボードへ戻る
            </Link>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 overflow-visible lg:overflow-hidden">
          {/* 左サイドバー: 目標設定 ＆ 🌟既存完コピ・タイムライン発光型ルーティン表 */}
          <div className="col-span-1 flex flex-col gap-6 overflow-visible lg:overflow-y-auto">
            
            {/* 戦略目標パネル */}
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-5 shadow-lg">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-xs font-bold tracking-widest text-orange-400 uppercase"> STRATEGIC GOALS</h3>
                <button onClick={() => setIsEditingGoals(!isEditingGoals)} className="text-[10px] text-gray-500 hover:text-white underline">
                  {isEditingGoals ? "LOCK" : "EDIT"}
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-gray-500 block mb-1">【MONTH_MISSION】</span>
                  {isEditingGoals ? (
                    <input type="text" value={goals.monthly} onChange={e => setGoals({...goals, monthly: e.target.value})} className="w-full bg-gray-900 border border-gray-700 p-1 rounded text-white" />
                  ) : (
                    <p className="text-gray-300 font-bold bg-gray-900/50 p-2 rounded border border-gray-800/60">{goals.monthly}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 🌟完コピ：時間帯ルーティンマトリクス（発光システム搭載） */}
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-5 shadow-lg flex flex-col flex-1 min-h-[400px] overflow-hidden">
              <h3 className="text-xs font-bold tracking-widest text-orange-400 uppercase mb-3"> ROUTINE TIMELINE MATRIX</h3>
              
              {/* 時間指定型追加フォーム */}
              <form onSubmit={handleCreateRoutine} className="grid grid-cols-3 gap-2 mb-4 bg-gray-900 p-2 rounded-lg border border-gray-800">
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
                <button type="submit" className="col-span-3 w-full bg-orange-600/20 border border-orange-500/30 hover:bg-orange-500 hover:text-black text-[10px] font-bold py-1 rounded transition uppercase">
                  + REGISTER ROUTINE SEQUENCE
                </button>
              </form>

              {/* 🌟24時間マトリクス描画（現在時刻のタスクがネオン発光するコア機能） */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {routines.map(routine => {
                  // 現在の時刻(hour)と、このルーティンのターゲット時間帯が完全一致しているか判定
                  const isCurrentActive = currentHour === routine.target_hour;

                  return (
                    <div
                      key={routine.id}
                      className={`flex items-center justify-between p-2.5 border rounded-lg transition-all duration-300 ${
                        routine.is_completed_today
                          ? "bg-gray-950 border-gray-900 opacity-30"
                          : isCurrentActive
                          ? "bg-orange-950/40 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.3)] animate-pulse text-orange-300 font-bold" // 🌟条件一致で激しくネオンオレンジに発光
                          : "bg-gray-900/40 border-gray-800/80 hover:border-gray-700"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                            EXEC_TIME: {String(routine.target_hour).padStart(2, "0")}:00
                          </span>
                        </div>
                      </div>

                      {/* 継続日数バッジ & 削除ボタン */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${isCurrentActive ? "bg-orange-500 text-black" : "bg-orange-950/30 text-orange-400 border border-orange-500/10"}`}>
                          <span>🔥</span>
                          <span>{routine.streak_days}D</span>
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

            {/* ナビゲーターボタン */}
            <div className="bg-[#14161d] border border-gray-800 rounded-xl p-4 flex flex-col gap-3">
              <button onClick={() => openNewModal(formattedSelectedDate)} className="w-full bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-bold py-2.5 px-4 rounded-lg text-xs tracking-widest uppercase transition">
                + ENGAGE NEW MISSION
              </button>
              <div className="grid grid-cols-3 gap-2 bg-gray-900 p-1 rounded-lg border border-gray-800">
                {(["day", "week", "month"] as const).map(mode => (
                  <button key={mode} onClick={() => setViewMode(mode)} className={`py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider transition ${viewMode === mode ? "bg-orange-500/20 text-orange-400 border border-orange-500/30" : "text-gray-400 hover:text-white"}`}>
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 右メイングリッド */}
          <div className="col-span-1 lg:col-span-3 bg-[#14161d] border border-gray-800 rounded-xl p-4 lg:p-6 shadow-xl flex flex-col overflow-hidden">
            
            {/* カレンダーヘッダーナビ */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 mb-4 border-b border-gray-800 pb-3">
              <div className="flex items-center gap-3">
                <button onClick={() => {
                  const d = new Date(selectedDate);
                  if (viewMode === "day") d.setDate(d.getDate() - 1);
                  if (viewMode === "week") d.setDate(d.getDate() - 7);
                  if (viewMode === "month") d.setMonth(d.getMonth() - 1);
                  setSelectedDate(d);
                }} className="px-2.5 py-1 bg-gray-900 border border-gray-800 rounded-lg hover:bg-gray-800 text-xs transition">◀</button>
                <h2 className="text-sm font-bold text-white select-none">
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
              <button onClick={() => setSelectedDate(new Date())} className="text-xs bg-gray-900 border border-gray-800 px-4 py-1.5 rounded-lg hover:bg-gray-800 text-gray-400 font-semibold transition">TODAY</button>
            </div>

            {/* 各種ビューエリア */}
            <div className="flex-1 overflow-y-auto pr-1">
              {loading ? (
                <div className="text-center py-20 text-xs text-orange-500/50 animate-pulse">SYNCING TIMELINE...</div>
              ) : viewMode === "day" ? (
                
                // --- Dayビュー（オレンジ横インジケーター） ---
                <div className="overflow-x-auto w-full">
                  <div className="relative min-h-[1200px] min-w-[500px]">
                    {getDateKey(selectedDate) === getDateKey(new Date()) && (
                      <div className="absolute left-14 right-0 border-t-2 border-orange-500 z-10 flex items-center pointer-events-none transition-all duration-500" style={{ top: `${currentTimePosition}px` }}>
                        <span className="bg-orange-500 text-black font-bold text-[8px] px-1 py-0.5 rounded-r transform -translate-y-1/2">CURRENT</span>
                      </div>
                    )}

                    {Array.from({ length: 24 }).map((_, hour) => {
                      const dayItems = getFilteredItems(formattedSelectedDate).filter(item => new Date(item.start_time).getHours() === hour);
                      const hourRoutines = routines.filter(r => r.target_hour === hour);
                      return (
                        <div key={hour} className="flex border-b border-gray-800/30 h-[50px] group hover:bg-gray-900/10" onClick={() => openNewModal(formattedSelectedDate, hour)}>
                          <div className="w-14 text-[10px] text-gray-600 font-mono pt-1 select-none">{String(hour).padStart(2, "0")}:00</div>
                          <div className="flex-1 p-0.5 flex gap-2 overflow-x-auto">
                            {/* ルーティン項目の描画 */}
                            {hourRoutines.map(r => (
                              <div key={`routine-${r.id}`} onClick={(e) => { e.stopPropagation(); }} className={`px-3 py-1 rounded-lg border text-xs flex justify-between items-center transition min-w-[150px] h-full ${r.is_completed_today ? "bg-gray-950 border-gray-900 opacity-40" : "bg-purple-950/40 border-purple-500/30 text-purple-300"}`}>
                                <span className={r.is_completed_today ? "line-through text-gray-600 truncate" : "truncate"}>🔁 {r.title}</span>
                                <button onClick={(e) => { e.stopPropagation(); handleToggleRoutine(r.id); }} className="w-4 h-4 border border-current flex items-center justify-center rounded text-[9px] hover:bg-white/10 flex-shrink-0">{r.is_completed_today ? "✓" : ""}</button>
                              </div>
                            ))}
                            {/* 通常カレンダー項目の描画 */}
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`px-3 py-1 rounded-lg border text-xs flex justify-between items-center cursor-pointer transition min-w-[150px] h-full ${item.is_completed ? "bg-gray-950 border-gray-900 opacity-40" : item.type === "event" ? "bg-orange-950/40 border-orange-500/30 text-orange-300" : "bg-blue-950/40 border-blue-500/30 text-blue-300"}`}>
                                <span className={item.is_completed ? "line-through text-gray-600" : "truncate"}>{item.title}</span>
                                <button onClick={(e) => toggleComplete(item.id, e)} className="w-4 h-4 border border-current flex items-center justify-center rounded text-[9px] hover:bg-white/10 flex-shrink-0">{item.is_completed ? "✓" : ""}</button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : viewMode === "week" ? (
                
                // --- 週ビュー ---
                <div className="overflow-x-auto w-full">
                  <div className="grid grid-cols-7 gap-2 h-full min-h-[450px] min-w-[700px]">
                    {weekDays.map((day, i) => {
                      const dateStr = getDateKey(day); const isToday = dateStr === getDateKey(new Date());
                      const isHoliday = !!holidays[dateStr]; const dayItems = getFilteredItems(dateStr);

                      return (
                        <div key={i} className={`bg-[#181a24] border rounded-xl p-2 flex flex-col min-h-[350px] ${isToday ? "border-orange-500 bg-orange-950/5" : "border-gray-800"}`}>
                          <div className="text-center border-b border-gray-800 pb-1 mb-2 flex flex-col items-center">
                            <span className={`text-[10px] font-bold ${day.getDay() === 0 || isHoliday ? "text-red-400" : day.getDay() === 6 ? "text-blue-400" : "text-gray-500"}`}>
                              {["日", "月", "火", "水", "木", "金", "土"][day.getDay()]}
                            </span>
                            <span className={`text-xs font-black ${isToday ? "text-orange-400 text-sm" : "text-white"}`}>{day.getDate()}</span>
                            {isHoliday && <span className="text-[8px] text-red-500 font-bold truncate w-full max-w-[65px]">{holidays[dateStr]}</span>}
                          </div>
                          <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5" onClick={() => openNewModal(dateStr)}>
                            {dayItems.map(item => (
                              <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`p-2 rounded-lg border text-[11px] flex flex-col gap-1 cursor-pointer transition ${item.is_completed ? "bg-gray-950 border-gray-900 opacity-30" : item.type === "event" ? "bg-orange-950/40 border-orange-500/20 hover:border-orange-500/40 text-orange-300" : "bg-blue-950/40 border-blue-500/20 hover:border-blue-500/40 text-blue-300"}`}>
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
                
                // --- 月ビュー（祝日直接マッピング） ---
                <div className="overflow-x-auto w-full">
                  <div className="flex flex-col gap-1 h-full min-h-[480px] min-w-[700px]">
                    <div className="grid grid-cols-7 text-center text-[10px] font-bold text-gray-500 border-b border-gray-800 pb-1">
                      {["月", "火", "水", "木", "金", "土", "日"].map((d, i) => <div key={i}>{d}</div>)}
                    </div>
                    {monthWeeks.map((week, wi) => (
                      <div key={wi} className="grid grid-cols-7 gap-1 flex-1 min-h-[75px]">
                        {week.map((day, di) => {
                          const dateStr = getDateKey(day); const isCurrentMonth = day.getMonth() === selectedDate.getMonth();
                          const isToday = dateStr === getDateKey(new Date()); const isHoliday = !!holidays[dateStr]; const dayItems = getFilteredItems(dateStr);

                          return (
                            <div key={di} onClick={() => openNewModal(dateStr)} className={`bg-[#181a24] border rounded-lg p-1 flex flex-col justify-between overflow-hidden cursor-pointer transition ${isToday ? "border-orange-500 bg-orange-950/5" : "border-gray-900/60"} ${!isCurrentMonth ? "opacity-20" : ""}`}>
                              <div className="flex justify-between items-center px-1">
                                <span className={`text-[10px] font-bold ${isToday ? "text-orange-400" : !isCurrentMonth ? "text-gray-700" : day.getDay() === 0 || isHoliday ? "text-red-400" : day.getDay() === 6 ? "text-blue-400" : "text-gray-400"}`}>
                                  {day.getDate()}
                                </span>
                                {isHoliday && isCurrentMonth && <span className="text-[7px] text-red-400 font-bold truncate max-w-[45px]">{holidays[dateStr]}</span>}
                              </div>
                              <div className="flex-1 overflow-hidden space-y-0.5 mt-1">
                                {dayItems.slice(0, 2).map(item => (
                                  <div key={item.id} onClick={(e) => { e.stopPropagation(); openEditModal(item); }} className={`text-[9px] px-1 py-0.5 rounded border truncate ${item.is_completed ? "bg-gray-950 border-gray-900 text-gray-600 line-through" : item.type === "event" ? "bg-orange-950/30 border-orange-500/10 text-orange-400" : "bg-blue-950/30 border-blue-500/10 text-blue-400"}`}>
                                    {item.title}
                                  </div>
                                ))}
                                {dayItems.length > 2 && <div className="text-[8px] text-gray-600 text-center">+{dayItems.length - 2} MORE</div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 作戦計画設定ポップアップモーダル */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-[#14161d] border-2 border-orange-500/40 rounded-2xl w-full max-w-md p-6 shadow-2xl">
              <h3 className="text-sm font-bold uppercase tracking-widest text-orange-400 mb-4"> MISSION CONFIGURATOR</h3>
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-gray-400 mb-1">TYPE</label>
                  <div className="grid grid-cols-2 gap-2 bg-gray-900 p-1 rounded-lg border border-gray-800">
                    <button onClick={() => setFormData({...formData, type: "event"})} className={`py-1.5 rounded-md font-bold transition ${formData.type === "event" ? "bg-orange-500 text-white" : "text-gray-400"}`}>EVENT</button>
                    <button onClick={() => setFormData({...formData, type: "task"})} className={`py-1.5 rounded-md font-bold transition ${formData.type === "task" ? "bg-blue-500 text-white" : "text-gray-400"}`}>TASK</button>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">MISSION_TITLE</label>
                  <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="作戦名を入力..." className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none focus:border-orange-500/50" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1">DATE</label>
                    <input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none text-[10px]" />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">START</label>
                    <select value={formData.hour} onChange={e => setFormData({...formData, hour: parseInt(e.target.value)})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i}>{i}:00</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">END</label>
                    <select value={formData.endHour} onChange={e => setFormData({...formData, endHour: parseInt(e.target.value)})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none">
                      {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i}>{i}:00</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">ROUTINE</label>
                  <select value={formData.repeat} onChange={e => setFormData({...formData, repeat: e.target.value})} className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none">
                    <option value="none">繰り返さない (NONE)</option>
                    <option value="daily">毎日 (DAILY)</option>
                    <option value="weekly">毎週 (WEEKLY)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">DESCRIPTION</label>
                  <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="任意の内容..." className="w-full bg-gray-900 border border-gray-800 rounded-lg p-2 text-white outline-none h-16 resize-none" />
                </div>
              </div>
              
              <div className="flex gap-3 mt-6 text-xs font-bold">
                {editingItemId && (
                  <button onClick={deleteItem} className="bg-red-950/60 border border-red-500 text-red-400 hover:bg-red-500 hover:text-black py-2 px-4 rounded-lg transition uppercase">ABORT</button>
                )}
                <div className="flex-1"></div>
                <button onClick={() => setIsModalOpen(false)} className="bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-400 py-2 px-4 rounded-lg transition uppercase">CANCEL</button>
                <button onClick={saveItem} className={`py-2 px-6 rounded-lg transition text-white uppercase tracking-wider ${formData.type === "event" ? "bg-orange-600 hover:bg-orange-500" : "bg-blue-600 hover:bg-blue-500"}`}>EXECUTE</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}