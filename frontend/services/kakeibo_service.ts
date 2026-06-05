// frontend/services/kakeibo_service.ts
const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export interface KakeiboTransactionInput {
  amount: number;
  category: string;
  note?: string | null;
  isFixedCost?: boolean;
}

export interface KakeiboFixedCostInput {
  amount: number;
  category: string;
  note: string;
  day_of_month: number;
}

export interface KakeiboBudgetInput {
  amount: number;
  month: string;
}

export const kakeiboService = {
  async fetchSummary() {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/summary`);
    if (!res.ok) throw new Error("Failed to fetch Kakeibo summary");
    return res.json();
  },

  async postTransaction(data: KakeiboTransactionInput) {
    const payload = {
      amount: data.amount,
      category: data.category,
      note: data.note || null,
      isFixedCost: data.isFixedCost ?? false
    };
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/transaction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save transaction");
    return res.json();
  },

  async postBudget(data: KakeiboBudgetInput) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/budget`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("Failed to save budget");
    return res.json();
  },

  async postFixedCost(data: KakeiboFixedCostInput) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/fixed-cost`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("Failed to save fixed cost config");
    return res.json();
  }
};
