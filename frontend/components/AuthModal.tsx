// frontend/components/AuthModal.tsx
'use client';

import { useState, useEffect } from 'react';

interface AuthModalProps {
  theme?: string;
  onAuthChange?: () => void;
  inline?: boolean;
}

export default function AuthModal({ theme = 'cyberpunk', onAuthChange, inline = false }: AuthModalProps) {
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

  const handleLogout = () => {
    if (confirm('ログアウトしますか？（未同期ログはIndexedDBに保持されます）')) {
      localStorage.removeItem('my_life_os_token');
      localStorage.removeItem('my_life_os_username');
      setAuthedUser(null);
      if (onAuthChange) onAuthChange();
      alert('ログアウトしました。ゲストモード（Mock）へ移行します。');
    }
  };

  const handleGuestLogin = async () => {
    setErrorMsg('');
    setLoading(true);
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    try {
      let token = "dev-guest-token";
      let user = "すこんぶ";
      
      try {
        const res = await fetch(`${apiBaseUrl}/api/v1/auth/guest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.token) token = data.token;
          if (data.username) user = data.username;
        }
      } catch (e) {
        console.warn("バックエンド接続エラーのためローカルトークンを使用します", e);
      }

      localStorage.setItem('my_life_os_token', token);
      localStorage.setItem('my_life_os_username', user);
      setAuthedUser(user);
      setIsOpen(false);
      if (onAuthChange) onAuthChange();
    } catch (err: any) {
      console.error(err);
      setErrorMsg('ゲストログインに失敗しました。');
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
        // 新規ユーザー登録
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
        // ログイン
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

  // テーマごとの装飾クラス決定
  const getThemeClasses = () => {
    if (theme === 'laferrari') {
      return {
        btn: 'border border-red-800 bg-red-950/40 hover:bg-red-600/20 text-red-400 rounded-sm px-3 py-1 text-xs transition-all font-mono tracking-widest',
        modalBg: 'bg-black border-2 border-red-600 text-white shadow-[0_0_30px_rgba(220,38,38,0.3)] p-6 rounded-none w-full max-w-sm relative z-50',
        input: 'w-full bg-neutral-900 border border-red-900/50 p-2 rounded-none text-white text-xs focus:border-red-600 outline-none mb-3 font-mono',
        submitBtn: 'w-full bg-red-700 hover:bg-red-600 text-white font-black py-2 rounded-none text-xs transition-all font-mono tracking-widest',
        guestBtn: 'w-full mt-2 border border-red-900/80 bg-red-950/30 hover:bg-red-900/40 text-red-300 font-bold py-2 rounded-none text-xs transition-all font-mono flex items-center justify-center gap-1.5',
        toggleText: 'text-red-500 hover:text-red-400 transition-all font-bold cursor-pointer text-[10px] text-center block mt-3 font-mono'
      };
    } else {
      // universal / default
      return {
        btn: 'border border-blue-800 bg-blue-950/40 hover:bg-blue-600/20 text-blue-400 rounded-xl px-3 py-1 text-xs transition-all font-mono uppercase tracking-widest shadow-md shadow-blue-950/50',
        modalBg: 'bg-gray-950 border-2 border-blue-500 text-white shadow-[0_0_30px_rgba(59,130,246,0.35)] p-6 rounded-2xl w-full max-w-sm relative z-50',
        input: 'w-full bg-gray-900 border border-blue-900 p-2 rounded-lg text-white text-xs focus:border-blue-400 outline-none mb-3 font-mono',
        submitBtn: 'w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-2 rounded-lg text-xs transition-all font-mono uppercase tracking-widest',
        guestBtn: 'w-full mt-2 border border-blue-500/30 bg-blue-950/40 hover:bg-blue-900/40 text-blue-300 font-bold py-2 rounded-lg text-xs transition-all font-mono flex items-center justify-center gap-1.5',
        toggleText: 'text-blue-500 hover:text-blue-400 transition-all font-bold cursor-pointer text-[10px] text-center block mt-3'
      };
    }
  };

  const style = getThemeClasses();

  if (inline) {
    return (
      <div className={style.modalBg}>
        <h3 className="text-sm font-black tracking-widest mb-4 font-mono text-center uppercase">
          {isRegister ? '🔒 新規登録' : '🔑 ログイン'}
        </h3>

        <form onSubmit={handleSubmit}>
          <div className="mb-1">
            <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">
              {isRegister ? 'ユーザー名' : 'ユーザー名 / メールアドレス'}
            </label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={style.input}
              required
              placeholder="sukonbu"
            />
          </div>

          {isRegister && (
            <div className="mb-1">
              <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">メールアドレス</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={style.input}
                required
                placeholder="sukonbu@example.com"
              />
            </div>
          )}

          <div className="mb-3">
            <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">パスワード</label>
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

          {/* ローカル開発用ゲストログインボタン */}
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
      {/* 認証状況トリガーボタン */}
      {authedUser ? (
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold text-gray-400 font-mono">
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

      {/* モーダルダイアログ */}
      {isOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          {/* オーバーレイ背景 */}
          <div 
            className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-pointer" 
            onClick={() => setIsOpen(false)}
          />
          
          <div className={style.modalBg}>
            <button 
              onClick={() => setIsOpen(false)}
              className="absolute right-3 top-3 text-gray-500 hover:text-gray-300 font-bold text-sm outline-none"
            >
              ✕
            </button>
            
            <h3 className="text-sm font-black tracking-widest mb-4 font-mono text-center uppercase">
              {isRegister ? '🔒 新規登録' : '🔑 ログイン'}
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="mb-1">
                <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">
                  {isRegister ? 'ユーザー名' : 'ユーザー名 / メールアドレス'}
                </label>
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={style.input}
                  required
                  placeholder="sukonbu"
                />
              </div>

              {isRegister && (
                <div className="mb-1">
                  <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">メールアドレス</label>
                  <input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={style.input}
                    required
                    placeholder="sukonbu@example.com"
                  />
                </div>
              )}

              <div className="mb-3">
                <label className="text-[9px] font-bold uppercase opacity-50 block mb-1">パスワード</label>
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

              {/* ローカル開発用ゲストログインボタン */}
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
