export type HealthInput = {
  excellent: boolean;
  good: boolean;
  bad: boolean;
  note: string | null;
  sleep_hours?: number | null;
  sleep_note?: string | null;
  morning_activity?: string | null;
};

const apiBaseUrl = process.env.NEXT_PUBLIC_HEALTH_API_URL || "http://127.0.0.1:8006";

function getAuthHeaders(includeJsonContentType = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers["Content-Type"] = "application/json";
  }
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("my_life_os_token");
    if (token){
      headers["Authorization"] = `Bearer ${token}`;
    }    
  }
  return headers;
}

export async function postHealthData(data: HealthInput) {
  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/health`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      throw new Error(`APIエラー  : ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Health送信エラー:', error);
    throw error;
  }
}

export type LifeStatusInput = {
  user_id?: number;
  date: string;
  sleep_hours: number;
  water_intake: number;
  exercise_minutes: number;
  meal_quality: 'clean' | 'normal' | 'noise';
  daily_image?: string | null; // Base64
};

export async function postLifeStatusData(data: LifeStatusInput) {
  try {

    const response = await fetch(`${apiBaseUrl}/api/v1/status`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`APIエラー: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('LifeStatus送信エラー:', error);
    throw error;
  }
}

// <img src> や <a href> では認証ヘッダーを送れないため、トークン付きで取得して Blob を返す
export async function fetchStatusImage(logId: number): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/api/v1/status/image/${logId}`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
  return await response.blob();
}

export async function fetchStatusHistory(limit = 50) {
  try {
    const response = await fetch(`${apiBaseUrl}/api/v1/status/history?limit=${limit}`,{
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('Status履歴取得エラー:', error);
    throw error;
  }
}

