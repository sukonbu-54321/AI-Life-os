// frontend/components/AuthModal.tsx
'use client';

import { useState, useEffect } from 'react';
import { pendingSyncService } from '../services/pending_sync_service';

interface AuthModalProps {
  theme?: string;
  onAuthChange?: () => void;
  inline?: boolean;
}

export default function AuthModal({ theme = 'universal', onAuthChange, inline = false }: AuthModalProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isRegister, setIsRegister] = useState<boolean>(false);

  // Form fields
  const [username, setUsername] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  // Auth state
  const [authedUser, setAuthedUser] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    const user = localStorage.getItem('my_life_os_username');
    if (user) {
      setAuthedUser(user);
    }
  }, []);

  const handleLogout = async () => {
    const isGuest = localStorage.getItem('my_life_os_is_guest') === 'true';
    const confirmMsg = isGuest
      ? 'ゲストセッションをログアウトしますか？（ゲスト利用中に保存したDBデータは自動消去されます）'
      : 'ログアウトしますか？（未同期ログはIndexedDBに保持されます）';

    if (!confirm(confirmMsg)) return;

    const token = localStorage.getItem('my_life_os_token');
    if (isGuest && token) {
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
      try {
        await fetch(`${apiBaseUrl}/api/v1/auth/guest/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.warn('ゲストログアウト時のDBクリーンアップ通信エラー:', err);
      }
      try {
        await pendingSyncService.clearPendingLogs();
      } catch (err) {
        console.warn('ゲスト未同期ログのクリアエラー:', err);
      }
      localStorage.removeItem('my_life_os_base_defense');
      localStorage.removeItem('my_life_os_setup_done');
      localStorage.removeItem('my_life_os_image_uploaded_date');
    }

    localStorage.removeItem('my_life_os_token');
    localStorage.removeItem('my_life_os_username');
    localStorage.removeItem('my_life_os_is_guest');
    setAuthedUser(null);
    if (onAuthChange) onAuthChange();
    alert(isGuest ? 'ログアウトし、ゲストデータを自動消去しました。' : 'ログアウトしました。');
  };

  const handleGuestLogin = async () => {
    setErrorMsg('');
    setLoading(true);
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || 'ゲストログインに失敗しました。');
      }

      localStorage.setItem('my_life_os_token', data.token);
      localStorage.setItem('my_life_os_username', data.username);
      localStorage.setItem('my_life_os_is_guest', 'true');
      setAuthedUser(data.username);
      setIsOpen(false);
      alert(`ゲストとしてログインしました（ログアウト時にテストデータは自動消去されます）`);
      if (onAuthChange) onAuthChange();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || '通信エラー: バックエンドが起動しているか確認してください。');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

    try {
      if (isRegister) {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email, password }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || 'ユーザー登録に失敗しました。');
        }

        alert('ユーザー登録に成功しました！ログインしてください。');
        setIsRegister(false);
        setPassword('');
      } else {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username_or_email: username, password }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || 'ログインに失敗しました。');
        }

        localStorage.setItem('my_life_os_token', data.token);
        localStorage.setItem('my_life_os_username', data.username);
        localStorage.setItem('my_life_os_is_guest', data.is_guest ? 'true' : 'false');
        setAuthedUser(data.username);
        setIsOpen(false);
        setUsername('');
        setEmail('');
        setPassword('');
        alert(`ようこそ、${data.username}さん！AI参謀とのホットラインがセキュリティ保護されました。`);
        if (onAuthChange) onAuthChange();
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || '通信エラーが発生しました。');
    } finally {
      setLoading(false);
    }
  };

  // テーマごとの装飾クラス決定 (案A: #1b1f29/#0d0f14, 案C: #1d2436/#0f131d)
  const getThemeClasses = () => {
    if (theme === 'laferrari') {
      return {
        btn: 'border border-red-500/45 border-t-red-400/60 bg-[#1b1f29]/90 hover:bg-red-600/25 text-red-300 hud-chamfer-sm px-3 py-1 text-xs transition-all font-mono tracking-wider cursor-pointer',
        modalBg: 'bg-[#1b1f29]/95 backdrop-blur-md border border-red-500/50 border-t-red-400/60 text-[#f1f5f9] shadow-[0_12px_36px_rgba(0,0,0,0.6)] p-6 hud-chamfer w-full max-w-sm relative z-50',
        input: 'w-full bg-[#0d0f14] border border-red-500/30 p-2.5 hud-chamfer-sm text-[#f1f5f9] placeholder-[#9ca3af] text-xs focus:border-red-400 outline-none mb-3 font-mono',
        submitBtn: 'w-full bg-red-600 hover:bg-red-500 text-[#f1f5f9] font-black py-2.5 hud-chamfer-sm text-xs transition-all font-mono tracking-widest cursor-pointer',
        guestBtn: 'w-full mt-2 border border-amber-500/40 bg-amber-950/25 hover:bg-amber-900/35 text-amber-300 font-bold py-2 hud-chamfer-sm text-xs transition-all font-mono flex items-center justify-center gap-1.5 cursor-pointer',
        toggleText: 'text-cyan-400 hover:text-cyan-300 transition-all font-bold cursor-pointer text-[10px] text-center block mt-3 font-mono'
      };
    } else {
      return {
        btn: 'border border-cyan-500/40 border-t-white/20 bg-[#1d2436]/90 hover:bg-cyan-500/20 text-cyan-300 hud-chamfer-sm px-3 py-1 text-xs transition-all font-mono uppercase tracking-wider shadow-md cursor-pointer',
        modalBg: 'bg-[#1d2436]/95 backdrop-blur-md border border-cyan-500/45 border-t-white/20 text-[#f1f5f9] shadow-[0_12px_36px_rgba(0,0,0,0.55)] p-6 hud-chamfer w-full max-w-sm relative z-50',
        input: 'w-full bg-[#0f131d] border border-cyan-500/30 p-2.5 hud-chamfer-sm text-[#f1f5f9] placeholder-[#9ca3af] text-xs focus:border-cyan-400 outline-none mb-3 font-mono',
        submitBtn: 'w-full bg-cyan-600 hover:bg-cyan-500 text-[#f1f5f9] font-black py-2.5 hud-chamfer-sm text-xs transition-all font-mono uppercase tracking-widest cursor-pointer',
        guestBtn: 'w-full mt-2 border border-emerald-500/35 bg-emerald-950/25 hover:bg-emerald-900/35 text-emerald-300 font-bold py-2 hud-chamfer-sm text-xs transition-all font-mono flex items-center justify-center gap-1.5 cursor-pointer',
        toggleText: 'text-cyan-400 hover:text-cyan-300 transition-all font-bold cursor-pointer text-[10px] text-center block mt-3'
      };
    }
  };

  const style = getThemeClasses();

  if (inline) {
    return (
      <div className={style.modalBg}>
        <h3 className="text-sm font-black tracking-widest mb-4 font-mono text-center uppercase text-[#f1f5f9]">
          {isRegister ? '🔒 新規登録' : '🔑 ログイン'}
        </h3>

        <form onSubmit={handleSubmit}>
          <div className="mb-1">
            <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">
              {isRegister ? 'ユーザー名' : 'ユーザー名 / メールアドレス'}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={style.input}
              required
              placeholder="username"
            />
          </div>

          {isRegister && (
            <div className="mb-1">
              <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">メールアドレス</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={style.input}
                required
                placeholder="user@example.com"
              />
            </div>
          )}

          <div className="mb-3">
            <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">パスワード</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={style.input}
              required
              placeholder="••••••••"
            />
          </div>

          {errorMsg && (
            <div className="text-[10px] text-red-400 font-bold mb-3 text-center">
              ⚠️ {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={style.submitBtn}
          >
            {loading ? '処理中...' : isRegister ? '新規アカウント作成' : 'ログイン'}
          </button>

          {!isRegister && (
            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={loading}
              className={style.guestBtn}
            >
              <span>👤</span> ゲストとしてログイン (開発用)
            </button>
          )}

          <span
            onClick={() => {
              setIsRegister(!isRegister);
              setErrorMsg('');
            }}
            className={style.toggleText}
          >
            {isRegister
              ? 'すでにアカウントをお持ちですか？ログインへ'
              : '初めてご利用ですか？アカウント新規作成へ'}
          </span>
        </form>
      </div>
    );
  }

  return (
    <div className="relative">
      {authedUser ? (
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] font-bold text-[#cbd5e1] font-mono">
            👤 {authedUser}さん
          </span>
          <button onClick={handleLogout} className={style.btn}>
            ログアウト
          </button>
        </div>
      ) : (
        <button onClick={() => setIsOpen(true)} className={style.btn}>
          🔑 ログイン
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm cursor-pointer"
            onClick={() => setIsOpen(false)}
          />

          <div className={style.modalBg}>
            <button
              onClick={() => setIsOpen(false)}
              className="absolute right-3.5 top-3 text-[#9ca3af] hover:text-[#f1f5f9] font-bold text-sm outline-none cursor-pointer"
            >
              ✕
            </button>

            <h3 className="text-sm font-black tracking-widest mb-4 font-mono text-center uppercase text-[#f1f5f9]">
              {isRegister ? '🔒 新規登録' : '🔑 ログイン'}
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="mb-1">
                <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">
                  {isRegister ? 'ユーザー名' : 'ユーザー名 / メールアドレス'}
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={style.input}
                  required
                  placeholder="username"
                />
              </div>

              {isRegister && (
                <div className="mb-1">
                  <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">メールアドレス</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={style.input}
                    required
                    placeholder="user@example.com"
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="text-[10px] font-bold uppercase text-[#9ca3af] block mb-1">パスワード</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={style.input}
                  required
                  placeholder="••••••••"
                />
              </div>

              {errorMsg && (
                <div className="text-[10px] text-red-400 font-bold mb-3 text-center">
                  ⚠️ {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={style.submitBtn}
              >
                {loading ? '処理中...' : isRegister ? '新規アカウント作成' : 'ログイン'}
              </button>

              {!isRegister && (
                <button
                  type="button"
                  onClick={handleGuestLogin}
                  disabled={loading}
                  className={style.guestBtn}
                >
                  <span>👤</span> ゲストとしてログイン (開発用)
                </button>
              )}

              <span
                onClick={() => {
                  setIsRegister(!isRegister);
                  setErrorMsg('');
                }}
                className={style.toggleText}
              >
                {isRegister
                  ? 'すでにアカウントをお持ちですか？ログインへ'
                  : '初めてご利用ですか？アカウント新規作成へ'}
              </span>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
