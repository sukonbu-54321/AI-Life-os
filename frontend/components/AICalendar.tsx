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
      // タイムラインルーティンの即時更新（カレンダーはイベント駆動で都度保存）
      await calendarService.toggleRoutine(id);
      await fetchCalendarData();
    } catch (e) {
      console.error(e);
      alert("ルーティンの更新に失敗しました。");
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
    <div className="p-6 border-2 border-orange-500 border-opacity-30 bg-black bg-opacity-20 rounded-2xl shadow-xl w-full max-w-md h-[400px] flex flex-col justify-between">
      <div>
        <h2 className="text-lg font-black text-orange-400 tracking-tighter flex items-center justify-between mb-3">
          <span>📅 AI CALENDAR STREAM</span>
          <button 
            onClick={fetchCalendarData} 
            className="text-[10px] bg-orange-950/40 border border-orange-800 text-orange-300 px-2 py-0.5 rounded hover:bg-orange-900 transition-all"
          >
            更新
          </button>
        </h2>

        {loading ? (
          <p className="text-xs text-gray-500 text-center py-20 animate-pulse font-mono">Loading calendar...</p>
        ) : (
          <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-800">
            {/* 予定リスト */}
            <div>
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Upcoming Operations</h3>
              {events.length === 0 ? (
                <p className="text-xs text-gray-600 italic">本日の予定はありません。</p>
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

            {/* 今日のルーティン */}
            <div>
              <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Today's Routines</h3>
              {routines.length === 0 ? (
                <p className="text-xs text-gray-600 italic">登録されたルーティンはありません。</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {routines.map(routine => (
                    <div
                      key={routine.id}
                      onClick={() => handleToggleRoutine(routine.id)}
                      className={`p-1.5 rounded-lg border text-[10px] flex items-center gap-1.5 cursor-pointer transition-all ${
                        routine.is_completed_today
                          ? 'bg-orange-950/10 border-orange-900/20 text-orange-400/50 line-through'
                          : 'bg-gray-900/40 border-gray-800 text-gray-300 hover:border-orange-500/40'
                      }`}
                    >
                      <span className="text-[9px]">{routine.is_completed_today ? "✓" : "⏰"}</span>
                      <span className="truncate flex-1">{routine.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="text-[9px] text-gray-500 font-mono flex justify-between border-t border-gray-900 pt-2 flex-shrink-0">
        <span>SSOT: PostgreSQL Sync</span>
        <a href="/calendar" className="text-orange-400 hover:underline">カレンダー詳細画面 ➔</a>
      </div>
    </div>
  );
}
