import { useState, useMemo, useEffect } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import {
  Plus, Trash2, CreditCard, Calendar, Tag, TrendingUp,
  Tv, Cloud, Music, Layers, Gamepad2, BookOpen, X,
  ChevronDown, Pencil, Check, BarChart2, List,
  ShoppingBag, Briefcase, Heart, Palette, Bot, Server,
  Film, Settings, Bell, AlertTriangle
} from "lucide-react";

// ═══════════════════════════════════════════════════════
// ── TAXONOMY：2階層カテゴリー定義 ───────────────────
// ═══════════════════════════════════════════════════════
const TAXONOMY = {
  "エンタメ・趣味": {
    color: "from-red-500 to-pink-600", bg: "bg-red-500/15", text: "text-red-300",
    border: "border-red-500/30", chart: "#f43f5e", icon: Film,
    tags: { "動画": { icon: Tv, chart: "#fb7185" }, "音楽": { icon: Music, chart: "#f472b6" },
            "推し活": { icon: Heart, chart: "#e879f9" }, "ゲーム": { icon: Gamepad2, chart: "#c084fc" },
            "その他": { icon: Tag, chart: "#94a3b8" } },
  },
  "クリエイティブ・学習": {
    color: "from-orange-500 to-amber-400", bg: "bg-orange-500/15", text: "text-orange-300",
    border: "border-orange-500/30", chart: "#f97316", icon: Palette,
    tags: { "デザイン": { icon: Palette, chart: "#fb923c" }, "3D・技術": { icon: Layers, chart: "#fbbf24" },
            "学習": { icon: BookOpen, chart: "#34d399" }, "その他": { icon: Tag, chart: "#94a3b8" } },
  },
  "インフラ・テック": {
    color: "from-blue-500 to-cyan-500", bg: "bg-blue-500/15", text: "text-blue-300",
    border: "border-blue-500/30", chart: "#38bdf8", icon: Server,
    tags: { "ストレージ": { icon: Cloud, chart: "#38bdf8" }, "AIツール": { icon: Bot, chart: "#818cf8" },
            "サーバー・開発": { icon: Server, chart: "#64748b" }, "その他": { icon: Tag, chart: "#94a3b8" } },
  },
  "ライフスタイル": {
    color: "from-lime-500 to-green-500", bg: "bg-lime-500/15", text: "text-lime-300",
    border: "border-lime-500/30", chart: "#84cc16", icon: ShoppingBag,
    tags: { "買い物": { icon: ShoppingBag, chart: "#a3e635" }, "美容・健康": { icon: Heart, chart: "#4ade80" },
            "食": { icon: Tag, chart: "#2dd4bf" }, "その他": { icon: Tag, chart: "#94a3b8" } },
  },
  "仕事・事務": {
    color: "from-indigo-500 to-violet-600", bg: "bg-indigo-500/15", text: "text-indigo-300",
    border: "border-indigo-500/30", chart: "#6366f1", icon: Briefcase,
    tags: { "ツール": { icon: Briefcase, chart: "#818cf8" }, "会計・管理": { icon: Tag, chart: "#a78bfa" },
            "その他": { icon: Tag, chart: "#94a3b8" } },
  },
  "その他": {
    color: "from-slate-400 to-slate-600", bg: "bg-slate-500/15", text: "text-slate-300",
    border: "border-slate-500/30", chart: "#94a3b8", icon: Tag,
    tags: { "その他": { icon: Tag, chart: "#94a3b8" } },
  },
};

const ALL_CATS = Object.keys(TAXONOMY);
const STORAGE_KEY = "my_sub_tracker_v5";
const SETTINGS_KEY = "my_sub_tracker_settings_v5";

const DEFAULT_SETTINGS = {
  monthlyLimit: 15000,  // 月の合計上限（円）
  alertEnabled: true,   // アラートのON/OFF
  renewalWarningDays: 7, // 更新日の何日前から警告するか
};

const INITIAL_SUBS = [
  { id: 1, name: "Netflix",         price: 1590, category: "エンタメ・趣味",      tag: "動画",      renewalDate: "2026-03-15" },
  { id: 2, name: "iCloud+",         price: 130,  category: "インフラ・テック",    tag: "ストレージ", renewalDate: "2026-03-08" },
  { id: 3, name: "YouTube Premium", price: 1280, category: "エンタメ・趣味",      tag: "動画",      renewalDate: "2026-03-22" },
  { id: 4, name: "Adobe CC",        price: 6480, category: "クリエイティブ・学習", tag: "デザイン",  renewalDate: "2026-04-01" },
];

const fmt = (n) => new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(n);
const daysUntil = (d) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
};
const resolveIcon = (category, tag) => {
  const cat = TAXONOMY[category];
  if (!cat) return Tag;
  return (tag && cat.tags[tag]?.icon) || cat.icon;
};

// ─── グラフ用 ─────────────────────────────────────────
const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#1a2035", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "8px 12px" }}>
      <p style={{ color: "#cbd5e1", fontSize: 12, margin: 0 }}>{payload[0].name}</p>
      <p style={{ color: "#fff", fontWeight: 700, fontSize: 14, margin: 0 }}>{fmt(payload[0].value)}</p>
    </div>
  );
};
const CustomLegend = ({ payload }) => (
  <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
    {payload.map(e => (
      <div key={e.value} className="flex items-center gap-1">
        <span className="w-2 h-2 rounded-full" style={{ background: e.color }} />
        <span className="text-xs text-slate-400">{e.value}</span>
      </div>
    ))}
  </div>
);

function ChartView({ subs }) {
  const [chartBy, setChartBy] = useState("category");
  const chartData = useMemo(() => {
    const map = {};
    subs.forEach(({ category, tag, price }) => {
      const key = chartBy === "tag" ? (tag || "その他") : category;
      const color = chartBy === "tag"
        ? (TAXONOMY[category]?.tags[tag]?.chart || "#94a3b8")
        : (TAXONOMY[category]?.chart || "#94a3b8");
      if (!map[key]) map[key] = { name: key, value: 0, color };
      map[key].value += price;
    });
    return Object.values(map).sort((a, b) => b.value - a.value);
  }, [subs, chartBy]);
  const total = chartData.reduce((s, d) => s + d.value, 0);
  if (!subs.length) return <div className="text-center py-16"><BarChart2 size={32} className="mx-auto mb-3 text-slate-600" /><p className="text-slate-500">データがありません</p></div>;
  return (
    <div className="rounded-3xl p-5 border border-white/10" style={{ background: "rgba(255,255,255,0.05)" }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-300">支出内訳</h2>
        <div className="flex gap-1 rounded-lg p-0.5" style={{ background: "rgba(255,255,255,0.08)" }}>
          {[["category", "カテゴリー"], ["tag", "タグ"]].map(([v, label]) => (
            <button key={v} onClick={() => setChartBy(v)}
              className="px-3 py-1 rounded-md text-xs font-medium transition-all"
              style={{ background: chartBy === v ? "#4f46e5" : "transparent", color: chartBy === v ? "#fff" : "#94a3b8" }}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
            {chartData.map(e => <Cell key={e.name} fill={e.color} stroke="transparent" />)}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend content={<CustomLegend />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-4 space-y-2">
        {chartData.map(({ name, value, color }) => (
          <div key={name} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
            <span className="text-sm text-slate-300 flex-1">{name}</span>
            <span className="text-xs text-slate-500 w-8 text-right">{Math.round((value / total) * 100)}%</span>
            <span className="text-sm font-semibold text-white w-24 text-right">{fmt(value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 設定モーダル ─────────────────────────────────────
function SettingsModal({ settings, onClose, onSave }) {
  const [form, setForm] = useState({ ...settings });
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  // 予算に対する使用率をプレビュー表示
  const usageExample = form.monthlyLimit > 0
    ? `例：¥${form.monthlyLimit.toLocaleString()} に設定すると、超過時にアラートが表示されます`
    : "上限なし";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center"
         style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(6px)" }}
         onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl p-6 pb-10 border border-white/10"
           style={{ background: "#1a2035" }}
           onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Settings size={18} color="#a5b4fc" />
            <h2 className="text-lg font-bold text-white">アラート設定</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255,255,255,0.1)" }}>
            <X size={16} color="#cbd5e1" />
          </button>
        </div>

        <div className="space-y-5">
          {/* アラートON/OFF */}
          <div className="flex items-center justify-between p-4 rounded-2xl border border-white/10"
               style={{ background: "rgba(255,255,255,0.05)" }}>
            <div className="flex items-center gap-3">
              <Bell size={18} color="#a5b4fc" />
              <div>
                <p className="text-sm font-semibold text-white">予算アラート</p>
                <p className="text-xs text-slate-400 mt-0.5">上限超過時にバナー表示</p>
              </div>
            </div>
            {/* トグルスイッチ：CSSのみで実装 */}
            <button onClick={() => set("alertEnabled", !form.alertEnabled)}
              className="relative w-12 h-6 rounded-full transition-all flex-shrink-0"
              style={{ background: form.alertEnabled ? "#6366f1" : "rgba(255,255,255,0.15)" }}>
              <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
                    style={{ left: form.alertEnabled ? "calc(100% - 1.375rem)" : "0.125rem", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
            </button>
          </div>

          {/* 月の合計上限 */}
          <div className={`transition-opacity ${form.alertEnabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}>
            <label className="block text-xs text-slate-400 mb-1.5">月の合計上限（円）</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm">¥</span>
              <input
                type="number"
                value={form.monthlyLimit}
                onChange={e => set("monthlyLimit", parseInt(e.target.value) || 0)}
                className="w-full rounded-xl pl-8 pr-4 py-3 text-sm text-white border border-white/10
                           focus:outline-none focus:border-indigo-500"
                style={{ background: "rgba(255,255,255,0.07)" }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1.5">{usageExample}</p>
          </div>

          {/* 更新警告日数 */}
          <div>
            <label className="block text-xs text-slate-400 mb-2">更新日の何日前から警告する？</label>
            {/* ステッパーUIで直感的に操作できるように */}
            <div className="flex items-center gap-3">
              <button onClick={() => set("renewalWarningDays", Math.max(1, form.renewalWarningDays - 1))}
                className="w-10 h-10 rounded-xl text-white font-bold text-lg flex items-center justify-center"
                style={{ background: "rgba(255,255,255,0.08)" }}>−</button>
              <div className="flex-1 text-center">
                <span className="text-3xl font-black text-white">{form.renewalWarningDays}</span>
                <span className="text-slate-400 text-sm ml-1">日前</span>
              </div>
              <button onClick={() => set("renewalWarningDays", Math.min(30, form.renewalWarningDays + 1))}
                className="w-10 h-10 rounded-xl text-white font-bold text-lg flex items-center justify-center"
                style={{ background: "rgba(255,255,255,0.08)" }}>＋</button>
            </div>
          </div>
        </div>

        <button onClick={() => { onSave(form); onClose(); }}
          className="w-full mt-6 py-4 rounded-2xl text-white font-bold text-base
                     flex items-center justify-center gap-2 active:scale-95 transition-transform"
          style={{ background: "linear-gradient(135deg, #6366f1, #7c3aed)" }}>
          <Check size={18} color="#fff" />
          設定を保存
        </button>
      </div>
    </div>
  );
}

// ─── 追加／編集モーダル ───────────────────────────────
function SubModal({ onClose, onSave, initial }) {
  const isEdit = !!initial;
  const [form, setForm] = useState(
    initial
      ? { name: initial.name, price: String(initial.price), category: initial.category, tag: initial.tag, renewalDate: initial.renewalDate }
      : { name: "", price: "", category: "エンタメ・趣味", tag: "動画", renewalDate: "" }
  );
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const handleCategoryChange = (cat) => {
    const firstTag = Object.keys(TAXONOMY[cat]?.tags || {})[0] || "";
    setForm(p => ({ ...p, category: cat, tag: firstTag }));
  };
  const tagsForCat = Object.keys(TAXONOMY[form.category]?.tags || {});
  const handleSave = () => {
    if (!form.name || !form.price || !form.renewalDate) return;
    onSave({ id: initial?.id ?? Date.now(), name: form.name, price: parseInt(form.price, 10), category: form.category, tag: form.tag, renewalDate: form.renewalDate });
    onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center"
         style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(6px)" }}
         onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl p-6 pb-10 border border-white/10"
           style={{ background: "#1a2035" }}
           onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">{isEdit ? "サブスクを編集" : "サブスクを追加"}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255,255,255,0.1)" }}><X size={16} color="#cbd5e1" /></button>
        </div>
        <div className="space-y-4">
          {[
            { label: "サービス名", key: "name", type: "text", ph: "例：Spotify" },
            { label: "月額料金（円）", key: "price", type: "number", ph: "例：980" },
            { label: "次回更新日", key: "renewalDate", type: "date", ph: "" },
          ].map(({ label, key, type, ph }) => (
            <div key={key}>
              <label className="block text-xs text-slate-400 mb-1.5">{label}</label>
              <input type={type} value={form[key]} onChange={e => set(key, e.target.value)} placeholder={ph}
                className="w-full rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500
                           border border-white/10 focus:outline-none focus:border-indigo-500"
                style={{ background: "rgba(255,255,255,0.07)" }} />
            </div>
          ))}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">カテゴリー</label>
            <div className="relative">
              <select value={form.category} onChange={e => handleCategoryChange(e.target.value)}
                className="w-full appearance-none rounded-xl px-4 py-3 text-sm text-white
                           border border-white/10 focus:outline-none focus:border-indigo-500"
                style={{ background: "#1a2035" }}>
                {ALL_CATS.map(c => <option key={c} value={c} style={{ background: "#1a2035" }}>{c}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-2">タグ</label>
            <div className="flex flex-wrap gap-2">
              {tagsForCat.map(t => {
                const TIcon = TAXONOMY[form.category]?.tags[t]?.icon || Tag;
                const isSelected = form.tag === t;
                const catDef = TAXONOMY[form.category];
                return (
                  <button key={t} onClick={() => set("tag", t)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${isSelected ? `${catDef.bg} ${catDef.text} ${catDef.border}` : "border-white/10 text-slate-400"}`}
                    style={{ background: isSelected ? undefined : "rgba(255,255,255,0.05)" }}>
                    <TIcon size={11} />{t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <button onClick={handleSave}
          className="w-full mt-6 py-4 rounded-2xl text-white font-bold text-base flex items-center justify-center gap-2 active:scale-95 transition-transform"
          style={{ background: "linear-gradient(135deg, #6366f1, #7c3aed)" }}>
          <Check size={18} color="#fff" />{isEdit ? "変更を保存" : "追加する"}
        </button>
      </div>
    </div>
  );
}

// ─── サブスクカード ───────────────────────────────────
function SubCard({ sub, onDelete, onEdit, warningDays }) {
  const cat = TAXONOMY[sub.category] || {};
  const Icon = resolveIcon(sub.category, sub.tag);
  const days = daysUntil(sub.renewalDate);
  const urgencyColor = days <= 0 ? "text-red-400" : days <= warningDays ? "text-orange-400" : "text-slate-500";
  const urgencyLabel = days < 0 ? `${Math.abs(days)}日超過` : days === 0 ? "本日！" : days <= warningDays ? `${days}日後⚠` : `${days}日後`;
  return (
    <div className="group relative rounded-2xl p-4 border border-white/10 transition-all duration-200 hover:scale-[1.01]"
         style={{ background: "rgba(255,255,255,0.05)" }}>
      <div className="flex items-center gap-3">
        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${cat.color || "from-slate-400 to-slate-500"} flex items-center justify-center flex-shrink-0`}>
          <Icon size={22} color="#fff" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white text-base truncate">{sub.name}</p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className={`inline-block text-xs px-2 py-0.5 rounded-full ${cat.bg} ${cat.text}`}>{sub.category}</span>
            {sub.tag && (
              <span className="inline-block text-xs px-2 py-0.5 rounded-full border border-white/10 text-slate-400"
                    style={{ background: "rgba(255,255,255,0.05)" }}>{sub.tag}</span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="font-bold text-white text-lg">{fmt(sub.price)}</p>
          <p className="text-xs text-slate-400">/ 月</p>
        </div>
      </div>
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/10">
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Calendar size={12} /><span>次回: {sub.renewalDate}</span>
        </div>
        <span className={`text-xs font-semibold ${urgencyColor}`}>{urgencyLabel}</span>
      </div>
      <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onEdit(sub)} className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{ background: "rgba(99,102,241,0.25)" }}><Pencil size={12} color="#a5b4fc" /></button>
        <button onClick={() => onDelete(sub.id)} className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{ background: "rgba(239,68,68,0.2)" }}><Trash2 size={12} color="#fca5a5" /></button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// ── メインコンポーネント ─────────────────────────────
// ═══════════════════════════════════════════════════════
export default function App() {
  const [subs, setSubs] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : INITIAL_SUBS; }
    catch { return INITIAL_SUBS; }
  });
  const [settings, setSettings] = useState(() => {
    try { const s = localStorage.getItem(SETTINGS_KEY); return s ? JSON.parse(s) : DEFAULT_SETTINGS; }
    catch { return DEFAULT_SETTINGS; }
  });

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(subs)); }, [subs]);
  const advanceToNextMonth = (dateStr) => {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().split("T")[0];
};

useEffect(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  setSubs(prev => prev.map(s => {
    let date = s.renewalDate;
    while (new Date(date) < today) {
      date = advanceToNextMonth(date);
    }
    return { ...s, renewalDate: date };
  }));
}, []);
  useEffect(() => { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }, [settings]);

  const [modal, setModal]         = useState(null);       // null | "add" | sub object
  const [showSettings, setShowSettings] = useState(false);
  const [view, setView]           = useState("list");
  const [filter, setFilter]       = useState({ cat: null, tag: null });

  const total  = useMemo(() => subs.reduce((a, s) => a + s.price, 0), [subs]);
  const annual = useMemo(() => total * 12, [total]);

  // 設定した上限に対する使用率（プログレスバー用）
  const budgetPct = settings.monthlyLimit > 0
    ? Math.min((total / settings.monthlyLimit) * 100, 100)
    : 0;
  const overBudget = settings.alertEnabled && settings.monthlyLimit > 0 && total > settings.monthlyLimit;

  const urgentCount = useMemo(() =>
    subs.filter(s => daysUntil(s.renewalDate) <= settings.renewalWarningDays).length, [subs, settings.renewalWarningDays]);

  const handleCatFilter = (cat) =>
    setFilter(p => p.cat === cat ? { cat: null, tag: null } : { cat, tag: null });
  const handleTagFilter = (tag) =>
    setFilter(p => ({ ...p, tag: p.tag === tag ? null : tag }));

  const filtered = useMemo(() => {
    let list = subs;
    if (filter.cat) list = list.filter(s => s.category === filter.cat);
    if (filter.tag) list = list.filter(s => s.tag === filter.tag);
    return list;
  }, [subs, filter]);

  const availableTags = filter.cat ? Object.keys(TAXONOMY[filter.cat]?.tags || {}) : [];
  const handleDelete = (id) => setSubs(p => p.filter(s => s.id !== id));
  const handleSave   = (sub) => setSubs(p => p.find(s => s.id === sub.id) ? p.map(s => s.id === sub.id ? sub : s) : [...p, sub]);

  return (
    <div className="min-h-screen text-white font-sans" style={{ background: "#0d1128" }}>
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-20 w-96 h-96 rounded-full"
             style={{ background: "rgba(99,102,241,0.18)", filter: "blur(80px)" }} />
        <div className="absolute top-1/2 -right-20 w-72 h-72 rounded-full"
             style={{ background: "rgba(124,58,237,0.13)", filter: "blur(80px)" }} />
      </div>

      <div className="relative max-w-md mx-auto px-4 pb-28">
        {/* ─── ヘッダー ─── */}
        <div className="pt-14 pb-6 flex items-end justify-between">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black tracking-tight"
                    style={{ background: "linear-gradient(90deg, #a5b4fc, #e879f9)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                Subly
              </span>
            </div>
            <h1 className="text-sm text-slate-400 mt-0.5 font-medium">
              サブスク管理
              {urgentCount > 0 && (
                <span className="ml-2 text-xs font-bold px-2 py-0.5 rounded-full align-middle"
                      style={{ background: "#f97316", color: "#fff" }}>⚠ {urgentCount}件</span>
              )}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {/* 設定ボタン */}
            <button onClick={() => setShowSettings(true)}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all"
              style={{ background: "rgba(255,255,255,0.08)" }}>
              <Settings size={16} color="#94a3b8" />
            </button>
            {/* リスト/グラフ切り替え */}
            <div className="flex gap-1 rounded-xl p-1" style={{ background: "rgba(255,255,255,0.08)" }}>
              {[["list", List], ["chart", BarChart2]].map(([v, Icon]) => (
                <button key={v} onClick={() => setView(v)}
                  className="w-9 h-8 rounded-lg flex items-center justify-center transition-all"
                  style={{ background: view === v ? "#4f46e5" : "transparent" }}>
                  <Icon size={16} color={view === v ? "#fff" : "#94a3b8"} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ─── 合計金額カード ─── */}
        <div className="rounded-3xl p-6 mb-4 border border-indigo-500/30"
             style={{ background: "linear-gradient(135deg, #4338ca, #4f46e5, #6d28d9)" }}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-indigo-200 text-sm font-medium">今月の合計支出</p>
              <p className="text-5xl font-black text-white mt-2 tracking-tight">{fmt(total)}</p>
              <p className="text-indigo-300 text-sm mt-3">
                年間換算：<span className="font-semibold text-indigo-100">{fmt(annual)}</span>
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
                 style={{ background: "rgba(255,255,255,0.2)" }}>
              <TrendingUp size={22} color="#fff" />
            </div>
          </div>

          {/* 予算プログレスバー：設定がONの時だけ表示 */}
          {settings.alertEnabled && settings.monthlyLimit > 0 && (
            <div className="mt-4 pt-4 border-t border-indigo-500/30">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-indigo-300">月予算</span>
                <span className={overBudget ? "text-red-300 font-semibold" : "text-indigo-200"}>
                  {fmt(total)} / {fmt(settings.monthlyLimit)}
                </span>
              </div>
              <div className="w-full h-2 rounded-full" style={{ background: "rgba(255,255,255,0.15)" }}>
                <div className="h-2 rounded-full transition-all duration-500"
                     style={{
                       width: `${budgetPct}%`,
                       background: overBudget ? "#ef4444" : budgetPct > 80 ? "#f97316" : "#a5b4fc"
                     }} />
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <CreditCard size={14} color="#a5b4fc" />
            <span className="text-indigo-200 text-sm">{subs.length} 件のサブスクリプション</span>
          </div>
        </div>

        {/* ─── 予算超過アラートバナー ─── */}
        {overBudget && (
          <div className="rounded-2xl px-4 py-3 mb-4 flex items-center gap-3 border border-red-500/30"
               style={{ background: "rgba(239,68,68,0.12)" }}>
            <AlertTriangle size={20} color="#f87171" />
            <div>
              <p className="text-sm font-semibold text-red-300">月の予算上限を超えています</p>
              <p className="text-xs text-red-400 mt-0.5">
                {fmt(total - settings.monthlyLimit)} オーバー / 右上の設定から上限を変更できます
              </p>
            </div>
          </div>
        )}

        {view === "chart" ? <ChartView subs={subs} /> : (
          <>
            {/* ─── カテゴリーフィルター（第1階層）─── */}
            {/* overflow-x-autoで横スクロール可能にしつつ、スクロールバーは非表示 */}
            <div className="overflow-x-auto pb-2 mb-2" style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
              <div className="flex gap-2" style={{ width: "max-content" }}>
                <button onClick={() => setFilter({ cat: null, tag: null })}
                  className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                  style={{ background: !filter.cat ? "#4f46e5" : "rgba(255,255,255,0.08)", color: !filter.cat ? "#fff" : "#94a3b8" }}>
                  すべて
                </button>
                {ALL_CATS.map(cat => {
                  const CatIcon = TAXONOMY[cat].icon;
                  const isActive = filter.cat === cat;
                  const catDef = TAXONOMY[cat];
                  return (
                    <button key={cat} onClick={() => handleCatFilter(cat)}
                      className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${isActive ? `${catDef.bg} ${catDef.text} ${catDef.border}` : "border-white/10 text-slate-400"}`}
                      style={{ background: isActive ? undefined : "rgba(255,255,255,0.08)" }}>
                      <CatIcon size={11} />{cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ─── タグフィルター（第2階層）─── */}
            {filter.cat && availableTags.length > 0 && (
              <div className="overflow-x-auto pb-2 mb-3 pl-2" style={{ scrollbarWidth: "none" }}>
                <div className="flex gap-2 items-center" style={{ width: "max-content" }}>
                  <span className="text-xs text-slate-500 flex-shrink-0">▸</span>
                  {availableTags.map(tag => {
                    const TIcon = TAXONOMY[filter.cat]?.tags[tag]?.icon || Tag;
                    const isActive = filter.tag === tag;
                    const catDef = TAXONOMY[filter.cat];
                    return (
                      <button key={tag} onClick={() => handleTagFilter(tag)}
                        className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${isActive ? `${catDef.bg} ${catDef.text} ${catDef.border}` : "border-white/10 text-slate-400"}`}
                        style={{ background: isActive ? undefined : "rgba(255,255,255,0.05)" }}>
                        <TIcon size={10} />{tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ─── リスト ─── */}
            <div className="space-y-3">
              {filtered.length === 0
                ? <div className="text-center py-16"><Tag size={32} className="mx-auto mb-3 text-slate-600" /><p className="text-slate-500">このフィルターには登録がありません</p></div>
                : filtered.map(sub => (
                    <SubCard key={sub.id} sub={sub} onDelete={handleDelete} onEdit={setModal}
                             warningDays={settings.renewalWarningDays} />
                  ))
              }
            </div>
          </>
        )}
      </div>

      {/* ─── FAB ─── */}
      <button onClick={() => setModal("add")}
        className="fixed bottom-8 right-6 w-14 h-14 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        style={{ background: "linear-gradient(135deg, #6366f1, #7c3aed)", boxShadow: "0 8px 32px rgba(99,102,241,0.45)" }}>
        <Plus size={26} color="#fff" />
      </button>

      {modal        && <SubModal onClose={() => setModal(null)} onSave={handleSave} initial={modal === "add" ? null : modal} />}
      {showSettings && <SettingsModal settings={settings} onClose={() => setShowSettings(false)} onSave={setSettings} />}
    </div>
  );
}