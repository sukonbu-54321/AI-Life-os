// frontend/services/kakeibo_service.ts
const BASE_URL = process.env.NEXT_PUBLIC_KAKEIBO_API_URL || "http://127.0.0.1:8005";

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

export const kakeiboService = {
  async fetchSummary(baseDefenseBalance = 54000) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/summary?base_defense_balance=${baseDefenseBalance}`,{
      headers: getAuthHeaders(),
    });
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
      headers: getAuthHeaders(true),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Failed to save transaction");
    return res.json();
  },

  async postBudget(data: KakeiboBudgetInput) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/budget`, {
      method: "POST",
      headers: getAuthHeaders(true),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("Failed to save budget");
    return res.json();
  },

  async postFixedCost(data: KakeiboFixedCostInput) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/fixed-cost`, {
      method: "POST",
      headers: getAuthHeaders(true),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("Failed to save fixed cost config");
    return res.json();
  },

  async postFinanceLog(data: { user_id?: number; date: string; noise_expense: number; investment_amount: number; side_income: number; power_memo?: string | null }) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/finance`, {
      method: "POST",
      headers: getAuthHeaders(true),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error("Failed to save daily finance log");
    return res.json();
  },

  async fetchTransactions(limit = 100) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/transactions?limit=${limit}`,{
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch transactions");
    return res.json();
  },

  async fetchFixedCosts() {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/fixed-costs`,{
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch fixed costs");
    return res.json();
  },

  async fetchFinanceHistory(limit = 50) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/finance/history?limit=${limit}`,{
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to fetch finance history");
    return res.json();
  },

  async deleteTransaction(id: number) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/transaction/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete transaction");
    return res.json();
  },

  async deleteFixedCost(id: number) {
    const res = await fetch(`${BASE_URL}/api/v1/kakeibo/fixed-cost/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to delete fixed cost");
    return res.json();
  }
};


