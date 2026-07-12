export type SelfUpdateInput = {
    activity_name: string;
    duration_minutes: number;
    category: string;
}

const apiBaseUrl = process.env.NEXT_PUBLIC_STUDY_API_URL || "http://127.0.0.1:8004";

export async function postSelfUpdateData(data: SelfUpdateInput) {
    try {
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

export type StudyPDCAInput = {
    user_id?: string;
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
            headers: { 'Content-Type': 'application/json' },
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
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment/history?limit=${limit}`);
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('Self-update履歴取得エラー', error);
        throw error;
    }
}

export async function fetchPdcaHistory(limit = 50) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/pdca/history?limit=${limit}`);
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('PDCA履歴取得エラー', error);
        throw error;
    }
}

export async function fetchXpStatus() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/v1/self-investment/xp`);
        if (!response.ok) throw new Error(`APIエラー: ${response.status}`);
        return response.json();
    } catch (error) {
        console.error('XPステータス取得エラー', error);
        throw error;
    }
}
