export interface HealthData {
  id?: number;
  excellent: boolean;
  good: boolean;
  bad: boolean;
  note?: string | null;
  recorded_at: string;
}

export interface VisionData {
  id?: number;
  content: string;
  term: string;
  desire_level?: number;
  desireLevel?: number;
  start_date?: string;
  target_date?: string;
  recorded_at: string;
}

export interface SummaryData {
  latest_health: {
    excellent: boolean;
    good: boolean;
    bad: boolean;
    note: string | null;
    sleep_hours?: number | null;
    sleep_score?: number | null;
    sleep_note?: string | null;
    morning_activity?: string | null;
  } | null;
  latest_vision: {
    content: string;
    term: string;
    desire_level: number;
    start_date?: string;
    target_date?: string;
    startDate?: string;
    targetDate?: string;
  } | null;
  latest_insight: { // ★第3の軸：思考・習慣を追加
    content: string;
    action_change: string;
    recorded_at: string;
  } | null;
  kakeibo_summary?: {
    monthly_budget: number;
    total_spent: number;
    remaining_budget: number;
    status: string;
    free_defense_balance?: number;
  } | null;
  delta: number;
  theoretical_progress: number;
  progress: number;
  remaining_days: number | null;
  the_one_thing: string;
  username?: string;
  brain_buff?: boolean;
  debug_alert?: string | null;
}

export interface SummaryResponse {
  success: boolean;
  data: SummaryData;
  error?: string | null;
  unauthorized?: boolean;
}

export async function fetchSummary(period: string = "all", baseDefenseBalance = 0): Promise<SummaryResponse> {
  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    const response = await fetch(`${apiBaseUrl}/api/v1/summary?period=${period}&base_defense_balance=${baseDefenseBalance}`, {
      headers
    });
    if (response.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('my_life_os_token');
        localStorage.removeItem('my_life_os_username');
        localStorage.removeItem('my_life_os_is_guest');
      }
      return {
        success: false,
        unauthorized: true,
        data: {
          latest_health: null,
          latest_vision: null,
          latest_insight: null,
          kakeibo_summary: null,
          theoretical_progress: 0,
          delta: 0,
          progress: 0,
          remaining_days: null,
          the_one_thing: "再ログインが必要です"
        },
        error: "認証トークンの有効期限が切れました。再度ログインしてください。"
      };
    }
    if (!response.ok) throw new Error(`Summary取得失敗`);
    return await response.json();
  } catch (error) {
    console.warn("バックエンドとの通信に失敗しました。サーバーが起動しているか確認してください。", error);
    // 【可用性(Availability)】通信失敗時もデフォルト値を返すことで、画面全体が真っ白になる（ハイドレーションエラー等）のを防ぐ防御的設計。
    return {
      success: false,
      data: {
        latest_health: null,
        latest_vision: null,
        latest_insight: null,
        kakeibo_summary: null,
        theoretical_progress: 0,
        delta: 0,
        progress: 0,
        remaining_days: null,
        the_one_thing: "サーバー未起動"
      },
      error: String(error)
    };
  }
}

export interface DBStatsResponse {
  success: boolean;
  stats: {
    kakeibo: number;
    health: number;
    study: number;
    vision: number;
    thought: number;
    total: number;
  };
}

export async function fetchDBStats(): Promise<DBStatsResponse> {
  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    const response = await fetch(`${apiBaseUrl}/api/v1/summary/db-stats`, { headers });
    if (!response.ok) throw new Error("DB stats fetch failed");
    return await response.json();
  } catch (error) {
    console.error("DB保存回数の取得に失敗しました", error);
    return {
      success: false,
      stats: { kakeibo: 0, health: 0, study: 0, vision: 0, thought: 0, total: 0 }
    };
  }
}