export type SelfUpdateInput = {
    activity_name: string;
    duration_minutes: number;
    category: string;
}

const apiBaseUrl = process.env.NEXT_PUBLIC_STUDY_API_URL || "http://127.0.0.1:8004";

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

export async function postSelfUpdateData(data: SelfUpdateInput) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment`, {
            method: 'POST',
            headers: getAuthHeaders(true),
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

export type StudyPDCAInput = {
    user_id?: number;
    date: string;
    plan_task: string;
    pomodoro_count: number;
    learned_check?: string | null;
    next_action?: string | null;
    is_success: boolean;
};

export async function postStudyPDCAData(data: StudyPDCAInput) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/pdca`, {
            method: 'POST',
            headers: getAuthHeaders(true),
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            throw new Error(`APIエラー: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        console.error('PDCA送信エラー', error);
        throw error;
    }
}

export async function fetchInvestmentHistory(limit = 50) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment/history?limit=${limit}`,{
            headers: getAuthHeaders(),
        });
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('Self-update履歴取得エラー', error);
        throw error;
    }
}

export async function fetchPdcaHistory(limit = 50) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/pdca/history?limit=${limit}`,{
            headers: getAuthHeaders(),
        });
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('PDCA履歴取得エラー', error);
        throw error;
    }
}

export async function fetchXpStatus() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment/xp`,{
            headers: getAuthHeaders(),
        });
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('XPステータス取得エラー', error);
        throw error;
    }
}

