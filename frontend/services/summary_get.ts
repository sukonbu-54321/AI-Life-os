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
  recorded_at: string;
}

export interface SummaryData {
  latest_health: {
    excellent: boolean;
    good: boolean;
    bad: boolean;
    note: string | null;
  } | null;
  latest_vision: {
    content: string;
    term: string;
    desire_level: number;
  } | null;
  latest_insight: { // ★第3の軸：思考・習慣を追加
    content: string;
    action_change: string;
    recorded_at: string;
  } | null;
  delta: number;
  theoretical_progress: number;
  progress: number;
  remaining_days: number; // ★ ここを追加！
  the_one_thing: string;
}

export interface SummaryResponse {
  success: boolean;
  data: SummaryData;
  error?: string | null;
}

export async function fetchSummary(): Promise<SummaryResponse> {
  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const response = await fetch(`${apiBaseUrl}/api/v1/summary`);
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
        theoretical_progress: 0,
        delta: 0,
        progress: 0,
        remaining_days: 0,
        the_one_thing: "サーバー未起動"
      },
      error: String(error)
    };
  }
}