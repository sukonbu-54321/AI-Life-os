'use client';

import { useState, useEffect, useCallback } from 'react';
import { calendarService, CalendarEvent, Routine } from '../services/calendar_post';

export default function AICalendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCalendarData = useCallback(async () => {
    try {
      setLoading(true);
      const today = new Date();
      const sd = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).toISOString();
      const ed = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3).toISOString();

      const [fetchedEvents, fetchedRoutines] = await Promise.all([
        calendarService.getEvents(sd, ed),
        calendarService.getRoutines()
      ]);

      setEvents(fetchedEvents);
      setRoutines(fetchedRoutines);
    } catch (e) {
      console.warn("カレンダー同期失敗", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const handleToggleRoutine = async (id: number) => {
    try {
      await calendarService.toggleRoutine(id);
      await fetchCalendarData();
    } catch (e) {
      console.error(e);
      alert("習慣の更新に失敗しました。");
    }
  };

  const getDayLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    if (d.toDateString() === today.toDateString()) return "【本日】";
    if (d.toDateString() === tomorrow.toDateString()) return "【明日】";
    return `【${d.getMonth() + 1}/${d.getDate()}】`;
  };

  return (
    <div className="p-4 sm:p-5 border-2 border-orange-500/30 bg-black/25 rounded-2xl shadow-xl w-full h-full min-h-[280px] flex flex-col justify-between">
      <div className="flex-1 min-h-0 flex flex-col">
        <h2 className="text-sm sm:text-base font-black text-orange-400 tracking-tighter flex items-center justify-between mb-2 shrink-0">
          <span>📅 カレンダー・直近の予定</span>
          <button 
            onClick={fetchCalendarData} 
            className="text-[10px] bg-orange-950/40 border border-orange-800 text-orange-300 px-2 py-0.5 rounded hover:bg-orange-900 transition-all"
          >
            更新
          </button>
        </h2>

        {loading ? (
          <p className="text-xs text-gray-500 text-center py-20 animate-pulse font-mono">読み込み中...</p>
        ) : (
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-800">
            {/* 予定リスト */}
            <div>
              <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">今後の予定</h3>
              {events.length === 0 ? (
                <p className="text-xs text-gray-600 italic">直近の予定はありません。</p>
              ) : (
                <div className="space-y-1.5">
                  {events.slice(0, 4).map(event => (
                    <div 
                      key={event.id}
                      className={`p-2 rounded-lg border text-xs flex justify-between items-center ${
                        event.is_completed 
                          ? 'bg-gray-950 border-gray-900 opacity-40 text-gray-500' 
                          : event.type === 'event'
                            ? 'bg-orange-950/30 border-orange-900/30 text-orange-300'
                            : 'bg-blue-950/30 border-blue-900/30 text-blue-300'
                      }`}
                    >
                      <span className="truncate flex-1">
                        <span className="font-bold mr-1">{getDayLabel(event.start_time)}</span>
                        {event.title}
                      </span>
                      <span className="text-[9px] opacity-60 ml-2 font-mono">
                        {new Date(event.start_time).getHours()}:00
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 今日の習慣 */}
            <div>
              <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">今日の習慣（日課）</h3>
              {routines.length === 0 ? (
                <p className="text-slate-500 text-xs py-1">登録されている日課はありません</p>
              ) : (
                <div className="space-y-1.5">
                  {routines.map(routine => (
                    <div
                      key={routine.id}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-all ${
                        routine.is_completed_today
                          ? 'bg-gray-950/60 border-gray-900 text-gray-500 line-through'
                          : 'bg-gray-900/60 border-gray-800 text-slate-200 hover:border-orange-500/40'
                      }`}
                    >
                      <div 
                        onClick={() => handleToggleRoutine(routine.id)}
                        className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                      >
                        <span className="text-xs">{routine.is_completed_today ? "✓" : "⏰"}</span>
                        <span className="truncate">{routine.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[11px] font-bold ${routine.is_completed_today ? "text-emerald-400" : "text-orange-400"}`}>
                          {routine.is_completed_today ? "完了" : `${String(routine.target_hour).padStart(2, "0")}:00`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="text-[9px] text-gray-500 font-mono flex justify-between border-t border-gray-900 pt-2 flex-shrink-0">
        <span>データ連携中</span>
        <a href="/calendar" className="text-orange-400 hover:underline">カレンダー詳細画面 ➔</a>
      </div>
    </div>
  );
}
