'use client';

import { useState, useEffect } from 'react';
import { kakeiboService } from '../../services/kakeibo_service';
import SpokeNav, { useLifeOsTheme } from '@/components/SpokeNav';

export default function KakeiboPage() {
  const [theme, setTheme] = useLifeOsTheme();
  const isLaferrari = theme === 'laferrari';
  const [summary, setSummary] = useState<any>({
    monthly_budget: 0,
    total_spent: 0,
    remaining_budget: 0,
    status: '未設定',
    free_defense_balance: 0
  });
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [fixedCosts, setFixedCosts] = useState<any[]>([]);
  const [financeHistory, setFinanceHistory] = useState<any[]>([]);

  // トランザクション入力用フォーム
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('食費');
  const [txNote, setTxNote] = useState('');
  const [txIsFixed, setTxIsFixed] = useState(false);

  // 固定費入力用フォーム
  const [fcAmount, setFcAmount] = useState('');
  const [fcCategory] = useState('固定費');
  const [fcNote, setFcNote] = useState('');
  const [fcDay, setFcDay] = useState('1');

  // 予算設定フォーム
  const [budgetAmount, setBudgetAmount] = useState('');

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // 初期資金・想定収入設定用
  const [baseDefense, setBaseDefense] = useState(0);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showEditSettingsModal, setShowEditSettingsModal] = useState(false);
  const [inputDefenseFunds, setInputDefenseFunds] = useState('');
  const [inputMonthlyIncome, setInputMonthlyIncome] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const setupDone = localStorage.getItem('my_life_os_setup_done');
      const savedBase = localStorage.getItem('my_life_os_base_defense');
      if (savedBase) {
        setBaseDefense(Number(savedBase));
        setInputDefenseFunds(savedBase);
      }
      if (setupDone !== 'true') {
        setShowSetupModal(true);
      }
    }
    loadData();
  }, []);

  async function loadData() {
    try {
      let savedBase = 0;
      if (typeof window !== 'undefined') {
        const localBase = localStorage.getItem('my_life_os_base_defense');
        if (localBase) {
          savedBase = Number(localBase);
          setBaseDefense(savedBase);
        }
      }
      const sumRes = await kakeiboService.fetchSummary(savedBase);
      if (sumRes.success) setSummary(sumRes.data);

      const txsRes = await kakeiboService.fetchTransactions();
      if (txsRes.success) setTransactions(txsRes.data);

      const fcRes = await kakeiboService.fetchFixedCosts();
      if (fcRes.success) setFixedCosts(fcRes.data);

      const finHist = await kakeiboService.fetchFinanceHistory();
      if (finHist.success) setFinanceHistory(finHist.data);
    } catch (err) {
      console.error(err);
    }
  }

  // 取引追加
  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!txAmount.trim() || Number(txAmount) <= 0) return;
    setLoading(true);
    setMsg({ type: '', text: '' });

    try {
      await kakeiboService.postTransaction({
        amount: Number(txAmount),
        category: txCategory,
        note: txNote,
        isFixedCost: txIsFixed
      });
      setMsg({ type: 'success', text: '支出取引を追加しました！当日の財務ログにも自動連携されました。' });
      setTxAmount('');
      setTxNote('');
      setTxIsFixed(false);
      loadData();
    } catch {
      setMsg({ type: 'error', text: '取引の保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 取引削除
  async function handleDeleteTransaction(id: number) {
    if (!window.confirm('この取引明細を削除しますか？当日の財務ログへの自動調整も行われます。')) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      await kakeiboService.deleteTransaction(id);
      setMsg({ type: 'success', text: '取引明細を削除しました。' });
      loadData();
    } catch {
      setMsg({ type: 'error', text: '取引の削除に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 固定費追加
  async function handleAddFixedCost(e: React.FormEvent) {
    e.preventDefault();
    if (!fcAmount.trim() || Number(fcAmount) <= 0 || !fcNote.trim()) return;
    setLoading(true);
    setMsg({ type: '', text: '' });

    try {
      await kakeiboService.postFixedCost({
        amount: Number(fcAmount),
        category: fcCategory,
        note: fcNote,
        day_of_month: Number(fcDay)
      });
      setMsg({ type: 'success', text: '固定費設定を登録しました。' });
      setFcAmount('');
      setFcNote('');
      setFcDay('1');
      loadData();
    } catch {
      setMsg({ type: 'error', text: '固定費の保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 固定費削除
  async function handleDeleteFixedCost(id: number) {
    if (!window.confirm('この固定費設定を削除しますか？当月の自動記録取引も合わせて削除されます。')) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      await kakeiboService.deleteFixedCost(id);
      setMsg({ type: 'success', text: '固定費設定を削除しました。' });
      loadData();
    } catch {
      setMsg({ type: 'error', text: '固定費設定の削除に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 初期設定登録
  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    const defense = Number(inputDefenseFunds);
    const income = Number(inputMonthlyIncome);
    if (isNaN(defense) || defense < 0 || isNaN(income) || income <= 0) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const currentMonthStr = new Date().toISOString().split('T')[0].substring(0, 7);
      await kakeiboService.postBudget({
        amount: income,
        month: currentMonthStr
      });
      localStorage.setItem('my_life_os_base_defense', String(defense));
      localStorage.setItem('my_life_os_setup_done', 'true');
      setBaseDefense(defense);
      setShowSetupModal(false);
      setMsg({ type: 'success', text: '初期設定が完了しました！' });
      loadData();
    } catch {
      setMsg({ type: 'error', text: '初期設定の保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 設定更新
  async function handleEditSettingsSubmit(e: React.FormEvent) {
    e.preventDefault();
    const defense = Number(inputDefenseFunds);
    const income = Number(inputMonthlyIncome);
    if (isNaN(defense) || defense < 0 || isNaN(income) || income <= 0) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const currentMonthStr = new Date().toISOString().split('T')[0].substring(0, 7);
      await kakeiboService.postBudget({
        amount: income,
        month: currentMonthStr
      });
      localStorage.setItem('my_life_os_base_defense', String(defense));
      setBaseDefense(defense);
      setShowEditSettingsModal(false);
      setMsg({ type: 'success', text: '設定を更新しました。' });
      loadData();
    } catch {
      setMsg({ type: 'error', text: '設定の保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // 予算変更
  async function handleUpdateBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!budgetAmount.trim() || Number(budgetAmount) <= 0) return;
    setLoading(true);
    setMsg({ type: '', text: '' });

    try {
      const currentMonthStr = new Date().toISOString().split('T')[0].substring(0, 7); // "2026-06"
      await kakeiboService.postBudget({
        amount: Number(budgetAmount),
        month: currentMonthStr
      });
      setMsg({ type: 'success', text: '今月の予算を設定しました。' });
      setBudgetAmount('');
      loadData();
    } catch {
      setMsg({ type: 'error', text: '予算の保存に失敗しました。' });
    } finally {
      setLoading(false);
    }
  }

  // バックエンドで計算された生存可能期間 (Survival Runway) のマッピング (改ざん防止)
  const survivalMonths = summary.survival_runway !== undefined ? summary.survival_runway.toFixed(1) : '∞';

  return (
    <div
      suppressHydrationWarning
      data-theme={theme}
      className={`min-h-screen flex flex-col text-[#f1f5f9] ${
        isLaferrari
          ? 'bg-[#12141a] font-laferrari hud-grid-bg-red hud-scanlines'
          : 'bg-[#141926] font-universal hud-grid-bg hud-scanlines'
      }`}
    >
      <SpokeNav theme={theme} onThemeChange={setTheme} />

      <div className="flex-1 p-4 sm:p-6 relative z-10">
        <header className="max-w-6xl mx-auto flex items-center justify-between mb-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className={`px-2 py-0.5 text-[10px] font-mono font-bold hud-chamfer-sm border ${isLaferrari ? 'bg-red-500/15 border-red-400/40 text-amber-300' : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'}`}>03</span>
            <span className="text-2xl">💰</span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#f1f5f9]">
                Kakeibo & Assets
              </h1>
              <p className="text-xs text-[#9ca3af]">貯める・増やす力の防衛残高可視化</p>
            </div>
          </div>
        </header>

        {msg.text && (
          <div className={`max-w-6xl mx-auto mb-6 p-4 hud-chamfer-sm text-sm font-semibold border ${
            msg.type === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
              : 'bg-red-950/50 border-red-500/40 text-red-300'
          }`}>
            {msg.text}
          </div>
        )}

        {/* サマリーカード・FIREメーターエリア */}
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">

          {/* 自由防衛費残高 */}
          <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] p-6 hud-chamfer relative shadow-2xl overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl"></div>
            <div className="flex justify-between items-start mb-3">
              <h2 className="text-xs font-extrabold text-emerald-400 uppercase tracking-widest">自由防衛費残高</h2>
              <button
                onClick={() => {
                  setInputDefenseFunds(String(baseDefense));
                  setInputMonthlyIncome(String(summary.monthly_budget || ''));
                  setShowEditSettingsModal(true);
                }}
                className="text-[#cbd5e1] hover:text-[#f1f5f9] text-xs border border-white/15 bg-[var(--hud-input)] hover:border-cyan-400/50 px-2.5 py-0.5 hud-chamfer-sm font-semibold transition-all cursor-pointer"
              >
                ⚙️ 設定変更
              </button>
            </div>
            <span className="text-4xl font-black font-mono tracking-tight text-[#f1f5f9]">
              ￥{summary.free_defense_balance?.toLocaleString()}
            </span>
            <p className="text-xs text-[#9ca3af] mt-3 leading-relaxed">
              ノイズ支出を削り、サイド収入を足した実質防衛資金。設定変更から初期防衛資金を登録できます。
            </p>
          </div>

          {/* 月次予算の進捗状況 */}
          <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] p-6 hud-chamfer relative shadow-2xl overflow-hidden">
            <h2 className="text-xs font-extrabold text-[#9ca3af] uppercase tracking-widest mb-3">今月の生活費予算</h2>
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-xl font-bold font-mono text-[#f1f5f9]">￥{summary.total_spent?.toLocaleString()} / ￥{summary.monthly_budget?.toLocaleString()}</span>
              <span className={`text-xs px-2 py-0.5 hud-chamfer-sm font-bold ${summary.status === '順調！' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                {summary.status}
              </span>
            </div>
            <p className="text-xs text-[#9ca3af] mt-2">
              残高: <span className="font-bold text-[#f1f5f9]">￥{summary.remaining_budget?.toLocaleString()}</span>
            </p>
            <div className="w-full bg-[var(--hud-input)] h-2 rounded-full mt-4 overflow-hidden border border-white/10">
              <div
                className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, ((summary.total_spent || 0) / (summary.monthly_budget || 1)) * 100)}%` }}
              ></div>
            </div>
          </div>

          {/* FIREペースメーター */}
          <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] p-6 hud-chamfer relative shadow-2xl overflow-hidden">
            <h2 className="text-xs font-extrabold text-cyan-400 uppercase tracking-widest mb-3">生存期間・FIREペース</h2>
            <span className="text-4xl font-black font-mono tracking-tight text-[#f1f5f9]">
              {survivalMonths} <span className="text-xs font-normal text-[#9ca3af]">ヶ月</span>
            </span>
            <p className="text-xs text-[#9ca3af] mt-3 leading-relaxed">
              自由防衛費だけで生活可能な予測月数（ランウェイ）。節約・入金力が高まるほどランウェイが伸びます。
            </p>
          </div>

        </div>

        <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* 左側：取引追加フォーム & 予算設定 & 固定費管理 */}
          <div className="lg:col-span-5 flex flex-col gap-6">

            {/* 取引追加 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                ➕ 支出取引の追加
              </h2>
              <form onSubmit={handleAddTransaction} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">金額 (￥)</label>
                  <input
                    type="number"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="例: 1200"
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">カテゴリー</label>
                    <select
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                    >
                      <option value="食費" className="bg-[#0f131d]">食費</option>
                      <option value="交際費" className="bg-[#0f131d]">交際費</option>
                      <option value="自己投資" className="bg-[#0f131d]">自己投資</option>
                      <option value="固定費" className="bg-[#0f131d]">固定費</option>
                      <option value="その他" className="bg-[#0f131d]">その他</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 cursor-pointer pb-3 select-none">
                      <input
                        type="checkbox"
                        checked={txIsFixed}
                        onChange={(e) => setTxIsFixed(e.target.checked)}
                        className="rounded border-white/20 bg-[var(--hud-input)] text-emerald-500 focus:ring-emerald-500 h-4 w-4"
                      />
                      <span className="text-xs font-semibold text-[#cbd5e1]">固定費である</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">メモ</label>
                  <input
                    type="text"
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                    placeholder="例: 食費、日用品、交際費"
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm cursor-pointer"
                >
                  取引を登録
                </button>
              </form>
            </div>

            {/* 予算設定変更 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                ⚙️ 月次予算の設定
              </h2>
              <form onSubmit={handleUpdateBudget} className="flex gap-2">
                <input
                  type="number"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="例: 120000"
                  className="flex-1 bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                  required
                />
                <button
                  type="submit"
                  className="px-6 py-2 bg-[var(--hud-input)] hover:bg-white/10 text-[#f1f5f9] hud-chamfer-sm font-bold text-xs transition-all border border-white/15 cursor-pointer"
                >
                  設定
                </button>
              </form>
            </div>

            {/* 固定費の登録・管理 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-md font-bold text-[#f1f5f9] mb-4 flex items-center gap-2">
                📌 自動固定費の登録
              </h2>
              <form onSubmit={handleAddFixedCost} className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">金額 (￥)</label>
                    <input
                      type="number"
                      value={fcAmount}
                      onChange={(e) => setFcAmount(e.target.value)}
                      placeholder="65000"
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#9ca3af] mb-1">記録日 (毎月)</label>
                    <input
                      type="number"
                      value={fcDay}
                      onChange={(e) => setFcDay(e.target.value)}
                      min={1}
                      max={31}
                      className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#9ca3af] mb-1">項目名・メモ</label>
                  <input
                    type="text"
                    value={fcNote}
                    onChange={(e) => setFcNote(e.target.value)}
                    placeholder="例: 家賃、携帯代、通信費"
                    className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] placeholder-[#9ca3af] focus:outline-none focus:border-emerald-400"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[var(--hud-input)] hover:bg-white/10 text-[#f1f5f9] border border-white/15 hud-chamfer-sm font-bold text-xs transition-all cursor-pointer"
                >
                  固定費に登録する
                </button>
              </form>

              <h3 className="text-xs font-bold text-[#9ca3af] mb-2">アクティブな固定費一覧</h3>
              <div className="max-h-40 overflow-y-auto space-y-2 scrollbar-thin">
                {fixedCosts.map((fc) => (
                  <div key={fc.id} className="p-2.5 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-[#f1f5f9]">{fc.note}</p>
                      <p className="text-[10px] text-[#9ca3af]">毎月 {fc.day_of_month} 日自動記録</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-emerald-400">￥{fc.amount.toLocaleString()}</span>
                      <button
                        onClick={() => handleDeleteFixedCost(fc.id)}
                        className="text-red-400 hover:text-red-300 font-bold px-1.5 py-0.5 hover:bg-red-500/15 rounded transition-all cursor-pointer"
                        title="削除"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* 右側：取引履歴リスト & 日次資産ログ履歴 */}
          <div className="lg:col-span-7 flex flex-col gap-6">

            {/* 取引履歴 */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">取引明細履歴 (直近100件)</h2>
              <div className="max-h-96 overflow-y-auto space-y-3 scrollbar-thin">
                {transactions.length === 0 ? (
                  <p className="text-xs text-[#9ca3af]">取引明細がありません。</p>
                ) : (
                  transactions.map((tx) => (
                    <div key={tx.id} className="p-3 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm flex justify-between items-center transition-all">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 hud-chamfer-sm text-[9px] font-bold ${
                            tx.category === '自己投資' ? 'bg-cyan-500/20 text-cyan-300' :
                            tx.category === '固定費' ? 'bg-amber-500/20 text-amber-300' :
                            'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            {tx.category}
                          </span>
                          {tx.is_fixed_cost && (
                            <span className="text-[9px] bg-red-500/20 text-red-300 px-2 py-0.5 hud-chamfer-sm font-bold">固定費</span>
                          )}
                          <span className="text-[10px] text-[#9ca3af] font-mono">
                            {new Date(tx.recorded_at).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#cbd5e1] font-medium">{tx.note || '詳細なし'}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-sm text-[#f1f5f9] font-mono">
                          ￥{tx.amount.toLocaleString()}
                        </span>
                        <button
                          onClick={() => handleDeleteTransaction(tx.id)}
                          className="text-red-400 hover:text-red-300 font-bold px-2 py-1 hover:bg-red-500/15 rounded transition-all cursor-pointer"
                          title="削除"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 日次資産ログ */}
            <div className="bg-[var(--hud-panel)] backdrop-blur-md border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-[#f1f5f9] mb-4">日次 5大資産ログ (SSOT)</h2>
              <div className="max-h-60 overflow-y-auto space-y-3 scrollbar-thin">
                {financeHistory.length === 0 ? (
                  <p className="text-xs text-[#9ca3af]">日次ログはありません。</p>
                ) : (
                  financeHistory.map((fin) => (
                    <div key={fin.id} className="p-3 bg-[var(--hud-input)] border border-white/10 hud-chamfer-sm text-xs font-mono">
                      <div className="flex justify-between items-center mb-2 border-b border-white/10 pb-1">
                        <span className="font-bold text-[#cbd5e1]">{fin.date}</span>
                        <span className="text-[#9ca3af]">ID: {fin.user_id}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-1.5 bg-[var(--hud-panel)] hud-chamfer-sm">
                          <p className="text-[9px] text-red-400">ノイズ支出</p>
                          <p className="font-bold text-[#f1f5f9]">￥{fin.noise_expense.toLocaleString()}</p>
                        </div>
                        <div className="p-1.5 bg-[var(--hud-panel)] hud-chamfer-sm">
                          <p className="text-[9px] text-cyan-400">自己投資額</p>
                          <p className="font-bold text-[#f1f5f9]">￥{fin.investment_amount.toLocaleString()}</p>
                        </div>
                        <div className="p-1.5 bg-[var(--hud-panel)] hud-chamfer-sm">
                          <p className="text-[9px] text-emerald-400">サイド収入</p>
                          <p className="font-bold text-[#f1f5f9]">￥{fin.side_income.toLocaleString()}</p>
                        </div>
                      </div>
                      {fin.power_memo && <p className="text-[10px] text-[#9ca3af] mt-2 font-sans">メモ: {fin.power_memo}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </main>
      </div>

      {/* 初期設定モーダル */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[var(--hud-panel-solid)] border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 max-w-md w-full shadow-2xl">
            <h2 className="text-lg font-black text-[#f1f5f9] mb-2 flex items-center gap-2">
              ⚙️ 初期資金・想定収入設定
            </h2>
            <p className="text-xs text-[#9ca3af] mb-4">
              Life-OS を開始する前に、ベースとなる防衛資金と今月の想定収入を入力してください。
            </p>
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#cbd5e1] mb-1">初期防衛資金 (円)</label>
                <input
                  type="number"
                  value={inputDefenseFunds}
                  onChange={(e) => setInputDefenseFunds(e.target.value)}
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                  placeholder="例: 50000"
                  required
                />
                <p className="text-[10px] text-[#9ca3af] mt-1">自己投資や無駄遣いの計算に使用するベース資金です。</p>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#cbd5e1] mb-1">今月の想定収入・予算 (円)</label>
                <input
                  type="number"
                  value={inputMonthlyIncome}
                  onChange={(e) => setInputMonthlyIncome(e.target.value)}
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                  placeholder="例: 100000"
                  required
                />
                <p className="text-[10px] text-[#9ca3af] mt-1">今月の生活費用の想定予算枠です。</p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm mt-2 cursor-pointer"
              >
                設定を確定してスタート
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 設定変更モーダル */}
      {showEditSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[var(--hud-panel-solid)] border border-[var(--hud-border)] border-t-[var(--hud-border-top)] hud-chamfer p-6 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-black text-[#f1f5f9] flex items-center gap-2">
                ⚙️ 設定の変更
              </h2>
              <button
                onClick={() => setShowEditSettingsModal(false)}
                className="text-[#9ca3af] hover:text-[#f1f5f9] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditSettingsSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#cbd5e1] mb-1">初期防衛資金 (円)</label>
                <input
                  type="number"
                  value={inputDefenseFunds}
                  onChange={(e) => setInputDefenseFunds(e.target.value)}
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#cbd5e1] mb-1">今月の想定収入・予算 (円)</label>
                <input
                  type="number"
                  value={inputMonthlyIncome}
                  onChange={(e) => setInputMonthlyIncome(e.target.value)}
                  className="w-full bg-[var(--hud-input)] border border-white/15 hud-chamfer-sm px-4 py-2.5 text-sm text-[#f1f5f9] focus:outline-none focus:border-emerald-400"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-[#f1f5f9] hud-chamfer-sm font-bold shadow-lg transition-all text-sm mt-2 cursor-pointer"
              >
                設定を更新する
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
