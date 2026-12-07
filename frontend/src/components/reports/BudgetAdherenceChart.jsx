import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { formatBDT } from '../../utils/currency.js';

const CustomBudgetTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-md text-xs space-y-1">
        <p className="font-semibold text-slate-800">{label}</p>
        {payload.map((entry, index) => (
          <div key={`entry-${index}`} className="flex items-center justify-between gap-3">
            <span className="text-slate-500">{entry.name}:</span>
            <span className="font-bold text-slate-900">{formatBDT(entry.value)}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export const BudgetAdherenceChart = ({ budgets = [] }) => {
  if (!budgets || budgets.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-xs text-slate-400">
        No monthly category budgets configured
      </div>
    );
  }

  const chartData = budgets.map((b) => ({
    category: b.category?.name || b.category,
    limit: b.limit,
    spent: b.spent || 0,
  }));

  return (
    <div className="h-64 w-full pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis
            dataKey="category"
            tick={{ fontSize: 11, fill: '#64748b' }}
            axisLine={{ stroke: '#e2e8f0' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(val) => `৳${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
          />
          <Tooltip content={<CustomBudgetTooltip />} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ paddingBottom: '10px', fontSize: '11px' }}
          />
          <Bar dataKey="limit" name="Budget Limit" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
          <Bar dataKey="spent" name="Actual Spent" fill="#6366f1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default BudgetAdherenceChart;
