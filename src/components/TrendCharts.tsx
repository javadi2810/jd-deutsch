'use client';

import React, { useState } from 'react';
import type { MonthlyFinancePoint } from '@/types';
import { formatToman } from '@/lib/receiptUpload';

interface FinanceTrendChartProps {
  data: MonthlyFinancePoint[];
  height?: number;
}

export const FinanceTrendChart: React.FC<FinanceTrendChartProps> = ({ data, height = 220 }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="py-12 text-center text-[13px] text-slate-500">
        هنوز داده‌ای برای رسم نمودار ثبت نشده است.
      </div>
    );
  }

  const W = 680;
  const H = height;
  const padL = 18;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const allValues = data.flatMap((d) => [d.platformRevenue, d.expenses, d.netProfit, 0]);
  const maxVal = Math.max(100000, ...allValues);
  const minVal = Math.min(0, ...allValues);
  const span = Math.max(1, maxVal - minVal);

  const xAt = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const yAt = (v: number) => padT + ((maxVal - v) / span) * innerH;
  const zeroY = yAt(0);

  const pathFor = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ');

  const areaFor = (vals: number[]) => {
    const line = pathFor(vals);
    return `${line} L ${xAt(vals.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${xAt(0).toFixed(1)} ${zeroY.toFixed(1)} Z`;
  };

  const revVals = data.map((d) => d.platformRevenue);
  const expVals = data.map((d) => d.expenses);
  const profitVals = data.map((d) => d.netProfit);

  const hovered = activeIdx !== null ? data[activeIdx] : data[data.length - 1];

  return (
    <div className="space-y-3">
      {/* Legend + active point readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            درآمد سایت
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            هزینه‌ها
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            سود خالص
          </span>
        </div>

        {hovered && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] bg-slate-50 dark:bg-[#0d1224] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 tabular-nums">
            <span className="font-bold text-slate-700 dark:text-slate-200">{hovered.label}:</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              درآمد {formatToman(hovered.platformRevenue)}
            </span>
            <span className="text-rose-600 dark:text-rose-400 font-semibold">
              هزینه {formatToman(hovered.expenses)}
            </span>
            <span
              className={`font-bold ${
                hovered.netProfit >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              خالص {formatToman(hovered.netProfit)}
            </span>
          </div>
        )}
      </div>

      {/* Responsive SVG */}
      <div className="w-full overflow-x-auto no-scrollbar">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[340px] h-auto select-none"
          role="img"
          aria-label="نمودار روند درآمد، هزینه و سود خالص"
        >
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + t * innerH;
            return (
              <line
                key={t}
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth="1"
                strokeDasharray={t === 1 ? undefined : '4 4'}
              />
            );
          })}

          {/* Zero baseline if negative profit exists */}
          {minVal < 0 && (
            <line
              x1={padL}
              x2={W - padR}
              y1={zeroY}
              y2={zeroY}
              stroke="currentColor"
              className="text-slate-400 dark:text-slate-600"
              strokeWidth="1.2"
            />
          )}

          {/* Area fills */}
          <path d={areaFor(revVals)} fill="url(#revGrad)" />
          <path d={areaFor(profitVals)} fill="url(#profitGrad)" />

          {/* Series lines */}
          <path
            d={pathFor(revVals)}
            fill="none"
            stroke="#6366f1"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathFor(expVals)}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathFor(profitVals)}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Interactive points & labels */}
          {data.map((d, i) => {
            const x = xAt(i);
            const isSel = activeIdx === i;
            return (
              <g
                key={d.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
              >
                <rect
                  x={x - innerW / Math.max(2, data.length * 2)}
                  y={0}
                  width={innerW / Math.max(1, data.length)}
                  height={H}
                  fill="transparent"
                />
                {isSel && (
                  <line
                    x1={x}
                    x2={x}
                    y1={padT}
                    y2={H - padB}
                    stroke="#6366f1"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                  />
                )}
                <circle cx={x} cy={yAt(d.platformRevenue)} r={isSel ? 5 : 3.5} fill="#6366f1" />
                <circle cx={x} cy={yAt(d.expenses)} r={isSel ? 4.5 : 3} fill="#f43f5e" />
                <circle cx={x} cy={yAt(d.netProfit)} r={isSel ? 5 : 3.5} fill="#10b981" />
                <text
                  x={x}
                  y={H - 10}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-semibold"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface MiniRevenueBarChartProps {
  data: Array<{ monthKey: string; label: string; netEarned: number; salesCount: number }>;
  barColor?: string;
  height?: number;
}

export const MiniRevenueBarChart: React.FC<MiniRevenueBarChartProps> = ({
  data,
  barColor = '#10b981',
  height = 140,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  if (!data.length) return null;

  const maxVal = Math.max(1, ...data.map((d) => d.netEarned));
  const active = activeIdx !== null ? data[activeIdx] : data[data.length - 1];

  return (
    <div className="space-y-2">
      {active && (
        <div className="flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{active.label}</span>
          <span className="font-bold text-slate-800 dark:text-slate-100">
            {formatToman(active.netEarned)} ({active.salesCount} فروش)
          </span>
        </div>
      )}
      <div className="flex items-end justify-between gap-2" style={{ height }}>
        {data.map((d, i) => {
          const pct = Math.max(4, Math.round((d.netEarned / maxVal) * 100));
          const isSel = activeIdx === i;
          return (
            <button
              key={d.monthKey}
              type="button"
              onMouseEnter={() => setActiveIdx(i)}
              onClick={() => setActiveIdx(i)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
            >
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className="w-full max-w-[38px] rounded-t-lg transition-all"
                  style={{
                    height: `${d.netEarned > 0 ? pct : 6}%`,
                    backgroundColor: d.netEarned > 0 ? barColor : 'rgba(148,163,184,0.28)',
                    opacity: activeIdx === null || isSel ? 1 : 0.6,
                  }}
                />
              </div>
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                {d.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
