// 【完全性(Integrity)】TypeScriptの型定義により、バックエンドが期待するデータ形式をフロントエンド側でも静的に保証。
export type InsightInput = {
  content: string;
  action_change: string;
}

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
// 【保守性(Maintainability)】API通信ロジックをサービスとして分離。URL変更等の影響を局所化。
export async function postInsightData(data: InsightInput) {
  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const response = await fetch(`${apiBaseUrl}/api/v1/insight`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`APIエラー: ${response.status}`);
    }

    return response.json();
  } catch (error) {
    console.error('Insight送信エラー', error);
    throw error;
  }
}