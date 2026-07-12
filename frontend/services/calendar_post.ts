// frontend/services/calendar_post.ts
const BASE_URL = process.env.NEXT_PUBLIC_CALENDAR_API_URL || "http://127.0.0.1:8002/api/v1";

export interface CalendarEventCreate {
  title: string;
  description?: string;
  start_time: string; // ISO String
  end_time: string;   // ISO String
  is_completed: boolean;
  type: "event" | "task"; // 既存UIのタイプ選択に対応
  repeat: string;        // "none" | "daily" | "weekly"
}

export interface CalendarEvent extends CalendarEventCreate {
  id: number;
  user_id: number;
  recorded_at: string;
}

export interface Routine {
  id: number;
  title: string;
  is_completed_today: boolean;
  streak_days: number;
  user_id: number;
  target_hour: number;
}

// エラー詳細をパースするためのヘルパー関数
async function handleError(res: Response, defaultMessage: string) {
  let errorDetail = defaultMessage;
  try {
    const data = await res.json();
    if (data && data.detail) {
      errorDetail = data.detail;
    }
  } catch (e) {
    console.log("エラーレスポンスのパースに失敗:", e);
    // ignore json parse error
  }
  throw new Error(errorDetail);
}

export const calendarService = {
  async getEvents(startDate?: string, endDate?: string): Promise<CalendarEvent[]> {
    try {
      const url = new URL(`${BASE_URL}/calendar`);
      if (startDate) url.searchParams.append("start_date", startDate);
      if (endDate) url.searchParams.append("end_date", endDate);
      
      const res = await fetch(url.toString());
      if (!res.ok) await handleError(res, "Failed to fetch calendar events");
      return await res.json();
    } catch (e) {
      console.warn("カレンダーイベントの取得に失敗しました。カレンダースポーク（ポート 8002）が起動しているか確認してください。", e);
      return [];
    }
  },

  async createEvent(event: CalendarEventCreate): Promise<CalendarEvent> {
    const res = await fetch(`${BASE_URL}/calendar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
    if (!res.ok) await handleError(res, "Failed to create event");
    return res.json();
  },

  async toggleStatus(eventId: number): Promise<CalendarEvent> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "PATCH",
    });
    if (!res.ok) await handleError(res, "Failed to toggle event status");
    return res.json();
  },

  async updateEvent(eventId: number, event: CalendarEventCreate): Promise<CalendarEvent> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
    if (!res.ok) await handleError(res, "Failed to update event");
    return res.json();
  },

  async deleteEvent(eventId: number): Promise<void> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "DELETE",
    });
    if (!res.ok) await handleError(res, "Failed to delete event");
  },

  async getRoutines(): Promise<Routine[]> {
    try {
      const res = await fetch(`${BASE_URL}/calendar/routines`);
      if (!res.ok) await handleError(res, "Failed to fetch routines");
      return await res.json();
    } catch (e) {
      console.warn("ルーティンリストの取得に失敗しました。カレンダースポーク（ポート 8002）が起動しているか確認してください。", e);
      return [];
    }
  },

  async createRoutine(title: string): Promise<Routine> {
    const res = await fetch(`${BASE_URL}/calendar/routines`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, is_completed_today: false, streak_days: 0 }),
    });
    if (!res.ok) await handleError(res, "Failed to create routine");
    return res.json();
  },

  async toggleRoutine(routineId: number): Promise<Routine> {
    const res = await fetch(`${BASE_URL}/calendar/routines/${routineId}/check`, {
      method: "PATCH",
    });
    if (!res.ok) await handleError(res, "Failed to toggle routine");
    return res.json();
  },

  async deleteRoutine(routineId: number): Promise<void> {
    const res = await fetch(`${BASE_URL}/calendar/routines/${routineId}`, {
      method: "DELETE",
    });
    if (!res.ok) await handleError(res, "Failed to delete routine");
  }
};