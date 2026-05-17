// 【完全性(Integrity)】送信データの型を定義し、バックエンドとの整合性を静的に保証。
export type HealthInput = {
  excellent: boolean;
  good: boolean;
  bad: boolean;
  note: string | null;
};

// 【保守性(Maintainability)】API通信係をサービス化。コンポーネントから通信詳細を隠蔽。
export async function postHealthData(data: HealthInput) {
  try {
    // FastAPIのURLへデータを送信 (localhost:8000 はバックエンドのアドレス)
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const response = await fetch(`${apiBaseUrl}/api/v1/health`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      // 400や500エラーが返ってきたらエラーを投げる
      throw new Error(`APIエラー  : ${response.status}`);
    }

    // 成功したらJSONデータを返す
    return await response.json();

  } catch (error) {
    console.error('Health送信エラー:', error);
    throw error;
  }
}