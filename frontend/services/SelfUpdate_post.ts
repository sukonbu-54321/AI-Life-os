// 【完全性(Integrity)】TypeScriptの型定義により、バックエンドが期待するデータ形式をフロントエンド側でも静的に保証。
export type SelfUpdateInput = {
    activity_name: string;
    duration_minutes: number;
    category: string;
}

// 【保守性(Maintainability)】API通信ロジックをサービスとして分離。URL変更等の影響を局所化。
export async function postSelfUpdateData(data: SelfUpdateInput) {
    try {
        const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            throw new Error(`APIエラー: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        console.error('Self-update送信エラー', error);
        throw error;
    }
}   