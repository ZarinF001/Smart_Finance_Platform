import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { formatBDT } from '../../utils/currency.js';

const PALETTE = [
  '#6366f1',
  '#f43f5e',
  '#10b981',
  '#f59e0b',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
  '#14b8a6',
];

const CustomPieTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white p-2.5 border border-slate-200 rounded-lg shadow-md text-xs">
        <p className="font-semibold text-slate-800">{data.category}</p>
        <p className="text-slate-600 mt-0.5">
          Amount: <span className="font-bold text-slate-900">{formatBDT(data.amount)}</span>
        </p>
        <p className="text-slate-500 text-[11px]">
          Share: <span className="font-semibold text-brand-600">{data.percentage}%</span>
        </p>
      </div>
    );
  }
  return null;
};

export const CategorySpendingPieChart = ({ data = [] }) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-slate-400">
        No expense category records found
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="h-60 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="amount"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={85}
              paddingAngle={3}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={PALETTE[index % PALETTE.length]}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomPieTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="w-full sm:w-1/2 space-y-2 max-h-56 overflow-y-auto pr-1">
        {data.map((item, index) => (
          <div
            key={item.category}
            className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: PALETTE[index % PALETTE.length] }}
              />
              <span className="font-medium text-slate-700 truncate">{item.category}</span>
            </div>
            <div className="text-right flex-shrink-0 pl-2">
              <span className="font-bold text-slate-900">{formatBDT(item.amount)}</span>
              <span className="text-[10px] text-slate-400 ml-1.5 font-mono">
                ({item.percentage}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CategorySpendingPieChart;
