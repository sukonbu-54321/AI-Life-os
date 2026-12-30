// ゲストの表示名は全員 "Guest" で区別できないため、ユーザー名ではなくトークン内の user_id を使う。
// ここでの読み取りは端末内の仕分け専用で、権限の検証はサーバー側が行う。
export function getCurrentUserId(): number | undefined {
  try {
    const token = localStorage.getItem('my_life_os_token');
    if (!token) return undefined;
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.user_id === 'number' ? payload.user_id : undefined;
  } catch {
    return undefined;
  }
}
