// ※SOPで定義した型（バックエンドのSchemaと同じ形）
export type HealthInput = {
  excellent: boolean;
  good: boolean;
  bad: boolean;
  note: string | null;
};

// バックエンドにデータを送る関数
export async function postHealthData(data: HealthInput) {
  try {
    // FastAPIのURLへデータを送信 (localhost:8000 はバックエンドのアドレス)
    const response = await fetch('http://localhost:8000/api/v1/health', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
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