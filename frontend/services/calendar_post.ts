// frontend/services/calendar_post.ts
const rawBaseUrl = (
  process.env.NEXT_PUBLIC_CALENDAR_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://127.0.0.1:8002"
).replace(/\/+$/, "");

// 環境変数に /api/v1 が含まれていても含まれていなくても正規化する
const BASE_URL = rawBaseUrl.endsWith("/api/v1") ? rawBaseUrl : `${rawBaseUrl}/api/v1`;

function getAuthHeaders(includeJsonContentType = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("my_life_os_token");
    if (token && token !== "dev-guest-token") {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
}

async function ensureValidToken(): Promise<void> {
  if (typeof window === "undefined") return;
  const existing = localStorage.getItem("my_life_os_token");
  if (existing && existing !== "dev-guest-token") return;
  try {
    const res = await fetch(`${BASE_URL}/auth/guest`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      if (data?.token) {
        localStorage.setItem("my_life_os_token", data.token);
      }
    }
  } catch {
    // ゲストトークン取得失敗時はフォールバックに任せる
  }
}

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
      await ensureValidToken();
      const url = new URL(`${BASE_URL}/calendar`);
      if (startDate) url.searchParams.append("start_date", startDate);
      if (endDate) url.searchParams.append("end_date", endDate);
      
      const res = await fetch(url.toString(), {
        headers: getAuthHeaders(false),
      });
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
      headers: getAuthHeaders(true),
      body: JSON.stringify(event),
    });
    if (!res.ok) await handleError(res, "Failed to create event");
    return res.json();
  },

  async toggleStatus(eventId: number): Promise<CalendarEvent> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "PATCH",
      headers: getAuthHeaders(false),
    });
    if (!res.ok) await handleError(res, "Failed to toggle event status");
    return res.json();
  },

  async updateEvent(eventId: number, event: CalendarEventCreate): Promise<CalendarEvent> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "PUT",
      headers: getAuthHeaders(true),
      body: JSON.stringify(event),
    });
    if (!res.ok) await handleError(res, "Failed to update event");
    return res.json();
  },

  async deleteEvent(eventId: number): Promise<void> {
    const res = await fetch(`${BASE_URL}/calendar/${eventId}`, {
      method: "DELETE",
      headers: getAuthHeaders(false),
    });
    if (!res.ok) await handleError(res, "Failed to delete event");
  },

  async getRoutines(): Promise<Routine[]> {
    try {
      await ensureValidToken();
      const res = await fetch(`${BASE_URL}/calendar/routines`, {
        headers: getAuthHeaders(false),
      });
      if (!res.ok) await handleError(res, "Failed to fetch routines");
      return await res.json();
    } catch (e) {
      console.warn("ルーティンリストの取得に失敗しました。カレンダースポーク（ポート 8002）が起動しているか確認してください。", e);
      return [];
    }
  },

  async createRoutine(title: string, targetHour: number = 9): Promise<Routine> {
    await ensureValidToken();
    const res = await fetch(`${BASE_URL}/calendar/routines`, {
      method: "POST",
      headers: getAuthHeaders(true),
      body: JSON.stringify({ title, target_hour: targetHour, is_completed_today: false, streak_days: 0 }),
    });
    if (!res.ok) await handleError(res, "Failed to create routine");
    return res.json();
  },

  async toggleRoutine(routineId: number): Promise<Routine> {
    const res = await fetch(`${BASE_URL}/calendar/routines/${routineId}/check`, {
      method: "PATCH",
      headers: getAuthHeaders(false),
    });
    if (!res.ok) await handleError(res, "Failed to toggle routine");
    return res.json();
  },

  async deleteRoutine(routineId: number): Promise<void> {
    const res = await fetch(`${BASE_URL}/calendar/routines/${routineId}`, {
      method: "DELETE",
      headers: getAuthHeaders(false),
    });
    if (!res.ok) await handleError(res, "Failed to delete routine");
  }
};
