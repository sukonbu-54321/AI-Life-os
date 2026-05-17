// 【完全性(Integrity)】TypeScriptの型定義により、バックエンドが期待するデータ形式（SOP準拠）をフロントエンド側でも静的に保証。
export type VisionInput = {
  content: string;
  term: 'short' | 'medium' | 'long';
  desireLevel: number;
};

// 【保守性(Maintainability)】API通信ロジックをサービスとして分離。URL変更等の影響を局所化。
export async function postVisionData(data: VisionInput) {
  try {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const response = await fetch(`${apiBaseUrl}/api/v1/vision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`APIエラー: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Vision送信エラー:', error);
    throw error;
  }
}