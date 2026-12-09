import React, { useState } from 'react';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import type { CatalogItem } from '../types';

interface MultiSelectBlockProps {
  title: string;
  subtitle?: string;
  items: CatalogItem[];
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onSelectAll?: () => void;
  onClearAll?: () => void;
  customItems?: string[];
  onAddCustom?: (text: string) => void;
  onRemoveCustom?: (idx: number) => void;
  accentColor?: 'indigo' | 'emerald' | 'amber' | 'pink' | 'cyan' | 'violet';
}

const ACCENT_STYLES = {
  indigo: {
    activeCard: 'bg-indigo-950/55 border-indigo-500/80 text-white shadow-sm shadow-indigo-500/10',
    checkbox: 'bg-indigo-500 text-white border-indigo-400',
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    btn: 'bg-indigo-600 hover:bg-indigo-500',
  },
  emerald: {
    activeCard: 'bg-emerald-950/50 border-emerald-500/80 text-white shadow-sm shadow-emerald-500/10',
    checkbox: 'bg-emerald-500 text-white border-emerald-400',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    btn: 'bg-emerald-600 hover:bg-emerald-500',
  },
  amber: {
    activeCard: 'bg-amber-950/45 border-amber-500/80 text-white shadow-sm shadow-amber-500/10',
    checkbox: 'bg-amber-500 text-slate-950 border-amber-400',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    btn: 'bg-amber-600 hover:bg-amber-500',
  },
  pink: {
    activeCard: 'bg-pink-950/45 border-pink-500/80 text-white shadow-sm shadow-pink-500/10',
    checkbox: 'bg-pink-500 text-white border-pink-400',
    badge: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
    btn: 'bg-pink-600 hover:bg-pink-500',
  },
  cyan: {
    activeCard: 'bg-cyan-950/45 border-cyan-500/80 text-white shadow-sm shadow-cyan-500/10',
    checkbox: 'bg-cyan-500 text-slate-950 border-cyan-400',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    btn: 'bg-cyan-600 hover:bg-cyan-500',
  },
  violet: {
    activeCard: 'bg-violet-950/50 border-violet-500/80 text-white shadow-sm shadow-violet-500/10',
    checkbox: 'bg-violet-500 text-white border-violet-400',
    badge: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    btn: 'bg-violet-600 hover:bg-violet-500',
  },
};

export const MultiSelectBlock: React.FC<MultiSelectBlockProps> = ({
  title,
  subtitle,
  items,
  selectedIds,
  onToggleId,
  onSelectAll,
  onClearAll,
  customItems = [],
  onAddCustom,
  onRemoveCustom,
  accentColor = 'indigo',
}) => {
  const [draft, setDraft] = useState('');
  const st = ACCENT_STYLES[accentColor];
  const totalSelected = selectedIds.length + customItems.length;

  return (
    <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-white">{title}</h3>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${st.badge}`}>
              Выбрано: {totalSelected}
            </span>
          </div>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>

        {(onSelectAll || onClearAll) && (
          <div className="flex items-center gap-1.5 text-[11px]">
            {onSelectAll && (
              <button
                type="button"
                onClick={onSelectAll}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                Все
              </button>
            )}
            {onClearAll && totalSelected > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
              >
                Очистить
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2">
        {items.map((item) => {
          const checked = selectedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleId(item.id)}
              className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-3 min-h-[52px] ${
                checked
                  ? st.activeCard
                  : 'bg-slate-950/65 border-slate-800/90 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition ${
                  checked ? st.checkbox : 'border-slate-600 bg-slate-900'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold leading-snug">{item.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{item.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom user-added items */}
      {customItems.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {customItems.map((c, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/40 text-xs text-indigo-100 font-medium"
            >
              <Sparkles className="w-3 h-3 text-indigo-300" />
              <span>{c}</span>
              {onRemoveCustom && (
                <button
                  type="button"
                  onClick={() => onRemoveCustom(idx)}
                  className="text-indigo-300 hover:text-rose-300 ml-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {onAddCustom && (
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && draft.trim()) {
                onAddCustom(draft.trim());
                setDraft('');
              }
            }}
            placeholder="Добавить свой собственный вариант в этот блок..."
            className="flex-1 rounded-xl bg-slate-950 border border-slate-700/90 px-3 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
          />
          <button
            type="button"
            onClick={() => {
              if (!draft.trim()) return;
              onAddCustom(draft.trim());
              setDraft('');
            }}
            className={`px-3.5 rounded-xl text-white text-xs font-bold flex items-center gap-1 shrink-0 min-h-[44px] ${st.btn}`}
          >
            <Plus className="w-4 h-4" /> Свой
          </button>
        </div>
      )}
    </div>
  );
};
