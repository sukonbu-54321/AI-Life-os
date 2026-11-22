// frontend/services/thought_service.ts
const BASE_URL = process.env.NEXT_PUBLIC_THINK_API_URL || "http://127.0.0.1:8003";

export interface ThoughtMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ThoughtsLogInput {
  category: "idea" | "insight" | "doc";
  content: string;
  user_id?: number;
  date?: string;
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

export const thoughtService = {
  // チャットメッセージの送信（一時履歴をボディに含める）
  async postChatMessage(message: string, history: ThoughtMessage[]) {
    const res = await fetch(`${BASE_URL}/api/v1/thought/chat`, {
      method: "POST",
      headers: getAuthHeaders(true),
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
      date: data.date || new Date().toISOString().split("T")[0]
    };
    const res = await fetch(`${BASE_URL}/api/v1/thought/save`, {
      method: "POST",
      headers:getAuthHeaders(true),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save thought document");
    return res.json();
  },

  // 保存済みのドキュメント一覧を取得
  async fetchSavedDocuments() {
    const res = await fetch(`${BASE_URL}/api/v1/thought/documents`, {
      headers: getAuthHeaders()
    });
    if (!res.ok) throw new Error("Failed to fetch thought documents");
    return res.json();
  }
};
