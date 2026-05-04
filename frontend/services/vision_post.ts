// SOPの「鉄の掟」通りの型定義
export type VisionInput = {
  content: string;
  term: 'short' | 'medium' | 'long';
  desireLevel: number;
};

export async function postVisionData(data: VisionInput) {
  try {
    const response = await fetch('http://localhost:8000/api/v1/vision', {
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