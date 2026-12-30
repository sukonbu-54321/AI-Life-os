import { getCurrentUserId } from './current_user';

// 生活防衛資金はこの端末にしか保存されないため、ログアウトで消さずユーザーごとのキーに分ける。
// 旧キー（ユーザーIDなし）の値は誰のものか判別できないので読み込まない。
function storageKey(): string {
  return `my_life_os_base_defense:${getCurrentUserId() ?? 'anonymous'}`;
}

// 未設定の場合は null（0円の設定と区別する）
export function getBaseDefense(): number | null {
  const saved = localStorage.getItem(storageKey());
  if (saved === null || isNaN(Number(saved))) return null;
  return Number(saved);
}

export function saveBaseDefense(amount: number): void {
  localStorage.setItem(storageKey(), String(amount));
}

export function clearBaseDefense(): void {
  localStorage.removeItem(storageKey());
}
