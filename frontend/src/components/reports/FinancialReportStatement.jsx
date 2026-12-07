import React from 'react';
import { Printer, FileSpreadsheet, Sparkles } from 'lucide-react';
import Button from '../common/Button.jsx';
import Badge from '../common/Badge.jsx';
import { formatBDT, formatDate } from '../../utils/currency.js';
import { notify } from '../../utils/notify.js';

export const FinancialReportStatement = ({ reportData }) => {
  if (!reportData) {
    return (
      <div className="p-8 text-center text-xs text-slate-400">
        No statement data available for this period
      </div>
    );
  }

  const {
    reportPeriod,
    executiveSummary,
    categoryBreakdown = [],
    budgetPerformance = [],
    savingsGoals = [],
    insights = [],
    statementTransactions = [],
    csvData,
  } = reportData;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCSV = () => {
    if (!csvData) {
      notify.error('No CSV data available to export');
      return;
    }

    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `SplitEasy-Statement-${reportPeriod.year}-${reportPeriod.month || 'All'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify.success('CSV financial statement downloaded');
  };

  const isSurplus = executiveSummary.netSavings >= 0;

  return (
    <div className="space-y-6 print:space-y-4 print:p-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 print:hidden">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Formatted Financial Statement & Export
          </h3>
          <p className="text-xs text-slate-500">
            Statement Period: {reportPeriod.month ? `Month ${reportPeriod.month}, ` : ''}
            {reportPeriod.year}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            iconLeft={FileSpreadsheet}
            onClick={handleDownloadCSV}
            className="text-xs"
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="primary"
            iconLeft={Printer}
            onClick={handlePrint}
            className="text-xs bg-slate-800 hover:bg-slate-900 text-white"
          >
            Print / Save PDF
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-subtle print:border-none print:shadow-none print:p-0 space-y-5">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Split Easy — Financial Statement
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Generated on {formatDate(reportPeriod.generatedAt || new Date())}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              Financial Health
            </span>
            <Badge
              variant={
                executiveSummary.financialHealthRating === 'EXCELLENT'
                  ? 'success'
                  : executiveSummary.financialHealthRating === 'GOOD'
                  ? 'neutral'
                  : 'error'
              }
              size="sm"
            >
              {executiveSummary.financialHealthRating}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Total Inflow
            </span>
            <p className="text-base font-bold text-emerald-600 tabular-nums mt-0.5">
              +{formatBDT(executiveSummary.totalIncome)}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Total Outflow
            </span>
            <p className="text-base font-bold text-rose-600 tabular-nums mt-0.5">
              −{formatBDT(executiveSummary.totalExpense)}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Net Surplus / Flow
            </span>
            <p
              className={`text-base font-bold tabular-nums mt-0.5 ${
                isSurplus ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {formatBDT(executiveSummary.netSavings, { showSign: true })}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
              Savings Rate
            </span>
            <p className="text-base font-bold text-indigo-600 tabular-nums mt-0.5">
              {executiveSummary.savingsRate}%
            </p>
          </div>
        </div>

        {insights.length > 0 && (
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2 break-inside-avoid">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Financial Insights</span>
            </div>
            <ul className="space-y-1.5 pl-4 list-disc text-xs text-slate-600">
              {insights.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {categoryBreakdown.length > 0 && (
          <div className="space-y-2 pt-1 break-inside-avoid">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Category-Wise Spending Breakdown
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                  <tr>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5 text-right">Transactions</th>
                    <th className="p-2.5 text-right">Total Spent</th>
                    <th className="p-2.5 text-right">Share (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categoryBreakdown.map((cat) => (
                    <tr key={cat.category} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-medium text-slate-800">{cat.category}</td>
                      <td className="p-2.5 text-right tabular-nums text-slate-600">{cat.count}</td>
                      <td className="p-2.5 text-right tabular-nums font-semibold text-rose-600">
                        {formatBDT(cat.amount)}
                      </td>
                      <td className="p-2.5 text-right tabular-nums text-slate-600 font-mono">
                        {cat.percentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {budgetPerformance.length > 0 && (
          <div className="space-y-2 pt-1 break-inside-avoid">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Monthly Budget Performance
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                  <tr>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5 text-right">Limit</th>
                    <th className="p-2.5 text-right">Actual Spent</th>
                    <th className="p-2.5 text-right">Remaining</th>
                    <th className="p-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {budgetPerformance.map((b) => (
                    <tr key={b.category} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-medium text-slate-800">{b.category}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(b.limit)}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(b.spent)}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(b.remaining)}</td>
                      <td className="p-2.5 text-right">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            b.status === 'EXCEEDED'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : b.status === 'WARNING'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {savingsGoals.length > 0 && (
          <div className="space-y-2 pt-1 break-inside-avoid">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Savings Goals Summary
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                  <tr>
                    <th className="p-2.5">Goal Name</th>
                    <th className="p-2.5 text-right">Target Amount</th>
                    <th className="p-2.5 text-right">Saved Amount</th>
                    <th className="p-2.5 text-right">Remaining</th>
                    <th className="p-2.5 text-right">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {savingsGoals.map((goal) => (
                    <tr key={goal._id || goal.name} className="hover:bg-slate-50/50">
                      <td className="p-2.5 font-medium text-slate-800">{goal.name}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(goal.targetAmount)}</td>
                      <td className="p-2.5 text-right tabular-nums text-emerald-700 font-semibold">
                        {formatBDT(goal.totalSaved || 0)}
                      </td>
                      <td className="p-2.5 text-right tabular-nums text-slate-600">
                        {formatBDT(
                          goal.remainingAmount ?? Math.max(0, (goal.targetAmount || 0) - (goal.totalSaved || 0))
                        )}
                      </td>
                      <td className="p-2.5 text-right tabular-nums font-semibold text-brand-700">
                        {goal.progressPercentage ?? 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {statementTransactions.length > 0 && (
          <div className="space-y-2 pt-1">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Statement Transactions ({statementTransactions.length} records)
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden text-xs max-h-80 overflow-y-auto print:max-h-none">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] sticky top-0">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statementTransactions.map((tx) => {
                    const isIncome = tx.type === 'INCOME';
                    return (
                      <tr key={`${tx.type}-${tx._id}`} className="hover:bg-slate-50/50">
                        <td className="p-2.5 text-slate-500 whitespace-nowrap">
                          {formatDate(tx.date)}
                        </td>
                        <td className="p-2.5 font-medium text-slate-800 truncate max-w-xs">
                          {tx.description || tx.category}
                        </td>
                        <td className="p-2.5 text-slate-600">{tx.category}</td>
                        <td
                          className={`p-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                            isIncome ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isIncome ? `+${formatBDT(tx.amount)}` : `−${formatBDT(tx.amount)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FinancialReportStatement;
