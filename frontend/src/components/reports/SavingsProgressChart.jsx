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
import { Target } from 'lucide-react';
import { formatBDT } from '../../utils/currency.js';

const CustomSavingsTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const item = payload[0]?.payload;
    return (
      <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-md text-xs space-y-1">
        <p className="font-semibold text-slate-800 border-b border-slate-100 pb-1">{label}</p>
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="text-slate-500">{entry.name}:</span>
            <span className="font-bold text-slate-900 font-mono">{formatBDT(entry.value)}</span>
          </div>
        ))}
        {item?.progressPercentage !== undefined && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
            <span className="text-slate-500">Progress:</span>
            <span className="font-bold text-emerald-600">{item.progressPercentage}%</span>
          </div>
        )}
      </div>
    );
  }
  return null;
};

export const SavingsProgressChart = ({ savingsSummary }) => {
  const goals = savingsSummary?.goals || [];

  if (!savingsSummary || goals.length === 0) {
    return (
      <div className="h-60 flex flex-col items-center justify-center text-xs text-slate-400 text-center px-4">
        <Target className="w-6 h-6 text-slate-300 mb-2" />
        <p className="font-medium text-slate-600">No active savings goals found</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Create a savings goal in the Savings Goals page to track progress visually.
        </p>
      </div>
    );
  }

  const chartData = goals.map((g) => ({
    name: g.name.length > 16 ? `${g.name.slice(0, 14)}…` : g.name,
    targetAmount: g.targetAmount || 0,
    totalSaved: g.totalSaved || 0,
    progressPercentage: g.progressPercentage || 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] font-semibold text-slate-400 uppercase block">Total Saved</span>
          <span className="font-bold text-emerald-600 tabular-nums mt-0.5 block">
            {formatBDT(savingsSummary.totalSaved || 0)}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] font-semibold text-slate-400 uppercase block">Total Target</span>
          <span className="font-bold text-slate-800 tabular-nums mt-0.5 block">
            {formatBDT(savingsSummary.totalTarget || 0)}
          </span>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
          <span className="text-[10px] font-semibold text-slate-400 uppercase block">Overall Progress</span>
          <span className="font-bold text-brand-700 tabular-nums mt-0.5 block">
            {savingsSummary.progressPercentage || 0}% ({savingsSummary.totalGoals || 0} goals)
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="name"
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
            <Tooltip content={<CustomSavingsTooltip />} />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="circle"
              wrapperStyle={{ paddingBottom: '10px', fontSize: '11px' }}
            />
            <Bar dataKey="targetAmount" name="Target Amount" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
            <Bar dataKey="totalSaved" name="Saved Amount" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default SavingsProgressChart;
