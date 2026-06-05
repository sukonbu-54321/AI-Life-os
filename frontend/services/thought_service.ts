// frontend/services/thought_service.ts
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export interface ThoughtMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  recorded_at: string;
}

export const thoughtService = {
  async fetchHistory() {
    const res = await fetch(`${BASE_URL}/api/v1/thought/history`);
    if (!res.ok) throw new Error("Failed to fetch chat history");
    return res.json();
  },

  async postChatMessage(message: string) {
    const res = await fetch(`${BASE_URL}/api/v1/thought/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });
    if (!res.ok) throw new Error("Failed to send message to AI Counselor");
    return res.json();
  }
};
