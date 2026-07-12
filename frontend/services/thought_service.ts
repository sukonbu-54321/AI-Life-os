// frontend/services/thought_service.ts
const BASE_URL = process.env.NEXT_PUBLIC_THINK_API_URL || "http://127.0.0.1:8003";

export interface ThoughtMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ThoughtsLogInput {
  category: "idea" | "insight" | "doc";
  content: string;
  user_id?: string;
  date?: string;
}

export const thoughtService = {
  // チャットメッセージの送信（一時履歴をボディに含める）
  async postChatMessage(message: string, history: ThoughtMessage[]) {
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    const res = await fetch(`${BASE_URL}/api/v1/thought/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({ message, history })
    });
    if (!res.ok) throw new Error("Failed to send message to AI Counselor");
    return res.json();
  },

  // コミットされたマークダウンなどの資料を保存
  async saveThoughtDocument(data: ThoughtsLogInput) {
    const payload = {
      category: data.category,
      content: data.content,
      user_id: data.user_id || "1",
      date: data.date || new Date().toISOString().split("T")[0]
    };
    const headers: HeadersInit = { "Content-Type": "application/json" };
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    const res = await fetch(`${BASE_URL}/api/v1/thought/save`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save thought document");
    return res.json();
  },

  // 保存済みのドキュメント一覧を取得
  async fetchSavedDocuments() {
    const headers: HeadersInit = {};
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('my_life_os_token');
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    const res = await fetch(`${BASE_URL}/api/v1/thought/documents`, {
      headers
    });
    if (!res.ok) throw new Error("Failed to fetch thought documents");
    return res.json();
  }
};
