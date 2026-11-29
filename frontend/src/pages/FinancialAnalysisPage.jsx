import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  HeartPulse,
  Calendar,
  RefreshCw,
  Loader2,
  AlertCircle,
  Info,
  Award,
  Repeat,
  CheckCircle2,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import analysisService from '../services/analysisService.js';
import { formatBDT, formatDate, MONTH_NAMES } from '../utils/currency.js';
import notify from '../utils/notify.js';

export const FinancialAnalysisPage = () => {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [threshold, setThreshold] = useState('2.0');
  const [activeTab, setActiveTab] = useState('health');

  const [healthData, setHealthData] = useState(null);
  const [topCategoriesData, setTopCategoriesData] = useState(null);
  const [patternsData, setPatternsData] = useState(null);
  const [unusualData, setUnusualData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const yearOptions = Array.from({ length: 6 }, (_, idx) => now.getFullYear() - 4 + idx);

  const loadAnalysis = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const periodParams = { month: selectedMonth, year: selectedYear };
      const [health, topCats, patterns, unusual] = await Promise.all([
        analysisService.getFinancialHealthSummary(periodParams),
        analysisService.getTopCategories(periodParams),
        analysisService.getSpendingPatterns(periodParams),
        analysisService.getUnusualExpenses({ ...periodParams, threshold }),
      ]);
      setHealthData(health);
      setTopCategoriesData(topCats);
      setPatternsData(patterns);
      setUnusualData(unusual);
    } catch (err) {
      const message = err.message || 'Unable to load financial analysis.';
      setError(message);
      notify.error(message);
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, selectedYear, threshold]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  const metrics = healthData?.metrics || {};
  const maxTrendAmount = Math.max(
    ...(patternsData?.monthlyTrends?.map((m) => m.totalAmount) || [0]),
    1
  );

  const getHealthBadgeVariant = (status) => {
    if (status === 'STRONG') return 'success';
    if (status === 'NEEDS_ATTENTION') return 'error';
    if (status === 'STABLE') return 'warning';
    return 'neutral';
  };

  const getHealthStatusLabel = (status) => {
    if (status === 'STRONG') return 'Strong';
    if (status === 'NEEDS_ATTENTION') return 'Needs Attention';
    if (status === 'STABLE') return 'Stable';
    return 'No Transactions';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-md bg-brand-50 text-brand-600 border border-brand-200/80">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Financial Analysis
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Historical spending patterns, unusual expense observations, top categories, and financial health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-subtle">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Select Month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <span className="text-slate-300">/</span>
            <select
              aria-label="Select Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <Button
            size="sm"
            variant="outline"
            iconLeft={RefreshCw}
            onClick={loadAnalysis}
            disabled={isLoading}
            className="text-xs"
          >
            Refresh
          </Button>
        </div>
      </div>

      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex space-x-6">
          {[
            { id: 'health', label: 'Financial Health', icon: HeartPulse },
            { id: 'categories', label: 'Top Categories', icon: Award },
            { id: 'patterns', label: 'Spending Patterns', icon: TrendingUp },
            {
              id: 'unusual',
              label: 'Unusual Expenses',
              icon: AlertTriangle,
              count: unusualData?.totalFlagged,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 px-1 border-b-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-brand-600 text-brand-700 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={loadAnalysis} className="text-rose-700 h-7">
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="p-16 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-brand-600 mb-2.5" />
          <p className="text-xs">Analyzing historical transactions...</p>
        </div>
      ) : (
        <>
          {activeTab === 'health' && (
            <div className="space-y-6">
              {!healthData?.hasData ? (
                <Card>
                  <EmptyState
                    icon={HeartPulse}
                    title={`No transactions in ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
                    description="Record incomes or expenses for this month to view calculated financial health metrics and observations."
                  />
                </Card>
              ) : (
                <>
                  <Card
                    title={`Calculated Financial Metrics — ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
                    subtitle="Figures computed directly from your recorded income and expense transactions"
                    action={
                      <Badge variant={getHealthBadgeVariant(healthData.healthStatus)} size="sm" dot>
                        {getHealthStatusLabel(healthData.healthStatus)}
                      </Badge>
                    }
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Total Income (Actual)
                        </span>
                        <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">
                          +{formatBDT(metrics.totalIncome)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {metrics.incomeTransactionCount} record(s)
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Total Expenses (Actual)
                        </span>
                        <p className="text-xl font-bold text-rose-600 tabular-nums mt-1">
                          −{formatBDT(metrics.totalExpense)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {metrics.expenseTransactionCount} record(s)
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Net Balance (Calculated)
                        </span>
                        <p
                          className={`text-xl font-bold tabular-nums mt-1 ${
                            metrics.netBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
                          }`}
                        >
                          {formatBDT(metrics.netBalance, { showSign: true })}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Income minus expenses
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Savings Rate (Calculated)
                        </span>
                        <p className="text-xl font-bold text-brand-700 tabular-nums mt-1">
                          {metrics.savingsRate !== null ? `${metrics.savingsRate}%` : 'N/A'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {metrics.expenseToIncomeRatio !== null
                            ? `Expense ratio: ${metrics.expenseToIncomeRatio}%`
                            : 'Requires recorded income'}
                        </p>
                      </div>
                    </div>
                  </Card>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card
                      title="System Observations & Trends"
                      subtitle="Objective positive and negative trends derived from period comparisons"
                    >
                      {healthData.observations?.length === 0 ? (
                        <p className="text-xs text-slate-400">No trend observations available.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {healthData.observations.map((obs, idx) => (
                            <div
                              key={idx}
                              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                                obs.type === 'POSITIVE'
                                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                                  : obs.type === 'NEGATIVE'
                                  ? 'bg-rose-50/50 border-rose-200 text-rose-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              {obs.type === 'POSITIVE' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                              ) : obs.type === 'NEGATIVE' ? (
                                <TrendingDown className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                              ) : (
                                <Info className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                              )}
                              <span>{obs.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>

                    <Card
                      title="Advisory Recommendations"
                      subtitle="Suggested actions (separate from calculated metrics)"
                    >
                      {healthData.recommendations?.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Your financial metrics for this month are balanced with no urgent recommendations.
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
                          {healthData.recommendations.map((rec, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {rec}
                            </li>
                          ))}
                        </ul>
                      )}
                    </Card>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'categories' && (
            <Card
              title={`Top Spending Categories — ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              subtitle="Ranked expense categories with share percentage and previous-month comparison"
            >
              {!topCategoriesData?.hasData ? (
                <EmptyState
                  icon={Award}
                  title={`No expense categories in ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
                  description="Add expenses in this month to see ranked category totals and comparisons."
                />
              ) : (
                <div className="space-y-5">
                  {topCategoriesData.highestCategory && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          #1 Highest Spending Category
                        </span>
                        <p className="text-base font-bold text-slate-900 mt-0.5">
                          {topCategoriesData.highestCategory.category}
                        </p>
                        <p className="text-xs text-slate-500">
                          {topCategoriesData.highestCategory.percentageShare}% of total monthly expenses (
                          {topCategoriesData.highestCategory.transactionCount} transactions)
                        </p>
                      </div>
                      <p className="text-xl font-extrabold text-rose-600 tabular-nums">
                        {formatBDT(topCategoriesData.highestCategory.totalAmount)}
                      </p>
                    </div>
                  )}

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] uppercase">
                        <tr>
                          <th className="px-4 py-2.5">Rank</th>
                          <th className="px-4 py-2.5">Category</th>
                          <th className="px-4 py-2.5 text-right">Count</th>
                          <th className="px-4 py-2.5 text-right">Total Spent</th>
                          <th className="px-4 py-2.5 text-right">Share</th>
                          <th className="px-4 py-2.5 text-right">Prev Month</th>
                          <th className="px-4 py-2.5 text-right">Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {topCategoriesData.categories.map((cat) => (
                          <tr key={cat.category} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3 font-bold text-slate-500">#{cat.rank}</td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              <div>{cat.category}</div>
                              <div className="w-full max-w-[140px] bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                                <div
                                  className="bg-brand-600 h-full rounded-full"
                                  style={{ width: `${Math.min(cat.percentageShare, 100)}%` }}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                              {cat.transactionCount}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                              {formatBDT(cat.totalAmount)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-600">
                              {cat.percentageShare}%
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-slate-500">
                              {formatBDT(cat.previousMonthAmount)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {cat.changePercent === null ? (
                                <span className="text-slate-400 text-[11px]">New</span>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    cat.changePercent > 0 ? 'text-rose-600' : 'text-emerald-600'
                                  }`}
                                >
                                  {cat.changePercent > 0 ? '+' : ''}
                                  {cat.changePercent}%
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </Card>
          )}

          {activeTab === 'patterns' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    {MONTH_NAMES[selectedMonth - 1]} {selectedYear} Spend
                  </span>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatBDT(patternsData?.comparisons?.selectedMonthTotal || 0)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    vs {patternsData?.comparisons?.previousMonthLabel}:{' '}
                    {formatBDT(patternsData?.comparisons?.previousMonthTotal || 0)}
                    {patternsData?.comparisons?.monthOverMonthChangePercent !== null &&
                      ` (${patternsData.comparisons.monthOverMonthChangePercent > 0 ? '+' : ''}${
                        patternsData.comparisons.monthOverMonthChangePercent
                      }%)`}
                  </p>
                </Card>

                <Card>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    {selectedYear} Annual Total
                  </span>
                  <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                    {formatBDT(patternsData?.comparisons?.selectedYearTotal || 0)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    vs {selectedYear - 1}: {formatBDT(patternsData?.comparisons?.previousYearTotal || 0)}
                    {patternsData?.comparisons?.yearOverYearChangePercent !== null &&
                      ` (${patternsData.comparisons.yearOverYearChangePercent > 0 ? '+' : ''}${
                        patternsData.comparisons.yearOverYearChangePercent
                      }%)`}
                  </p>
                </Card>

                <Card>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Monthly Avg ({selectedYear})
                  </span>
                  <p className="text-xl font-bold text-brand-700 tabular-nums mt-1">
                    {formatBDT(patternsData?.comparisons?.yearlyMonthlyAverage || 0)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Across active spending months
                  </p>
                </Card>
              </div>

              <Card
                title={`Monthly Spending Trend (${selectedYear})`}
                subtitle="Month-by-month actual expense totals for the selected year"
              >
                {!patternsData?.hasData ? (
                  <EmptyState
                    icon={TrendingUp}
                    title={`No spending patterns found for ${selectedYear}`}
                    description="Historical spending trends will appear once expense records exist in this year."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {patternsData.monthlyTrends.map((m) => {
                      const widthPct = Math.round((m.totalAmount / maxTrendAmount) * 100);
                      const isSelected = m.month === selectedMonth;
                      return (
                        <div key={m.month} className="flex items-center gap-3 text-xs">
                          <span
                            className={`w-10 font-medium ${
                              isSelected ? 'text-brand-700 font-bold' : 'text-slate-600'
                            }`}
                          >
                            {m.monthLabel}
                          </span>
                          <div className="flex-1 bg-slate-100 rounded-full h-2.5 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isSelected ? 'bg-brand-600' : 'bg-slate-400'
                              }`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                          <span className="w-28 text-right font-semibold tabular-nums text-slate-800">
                            {formatBDT(m.totalAmount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card
                  title="Recurring Spending Patterns"
                  subtitle="Categories with consistent activity across multiple months"
                >
                  {!patternsData?.recurringPatterns?.length ? (
                    <p className="text-xs text-slate-500">
                      Insufficient multi-month history to confirm recurring spending patterns.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {patternsData.recurringPatterns.map((pat) => (
                        <div key={pat.category} className="py-2.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <Repeat className="w-3.5 h-3.5 text-brand-600" />
                            <div>
                              <p className="font-semibold text-slate-800">{pat.category}</p>
                              <p className="text-[11px] text-slate-500">
                                {pat.monthsObserved} months • {pat.occurrences} entries
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900 tabular-nums">
                              Avg {formatBDT(pat.averageAmount)}
                            </p>
                            <Badge variant={pat.consistency === 'HIGH' ? 'success' : 'neutral'} size="sm">
                              {pat.consistency}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card title="Pattern Insights" subtitle="Key observations from your spending history">
                  <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
                    {(patternsData?.insights || []).map((ins, idx) => (
                      <li key={idx}>{ins}</li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}

          {activeTab === 'unusual' && (
            <Card
              title={`Unusual Expense Observations — ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              subtitle="Statistical comparison against your historical category spending baseline"
              action={
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">Sensitivity:</span>
                  <select
                    aria-label="Anomaly Sensitivity"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700 focus:outline-none"
                  >
                    <option value="1.5">1.5x Baseline</option>
                    <option value="2.0">2.0x Baseline</option>
                    <option value="3.0">3.0x Baseline</option>
                  </select>
                </div>
              }
            >
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <span>{unusualData?.observationDisclaimer}</span>
                </div>

                {!unusualData?.hasPeriodTransactions ? (
                  <EmptyState
                    icon={AlertTriangle}
                    title={`No expenses recorded in ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
                    description="There are no expense transactions to evaluate for this period."
                  />
                ) : !unusualData?.hasSufficientHistory ? (
                  <div className="p-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200 text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">Insufficient Historical Baseline</p>
                    <p className="mt-1">
                      At least 3 historical transactions per category are needed before flagging unusual expenses.
                    </p>
                  </div>
                ) : unusualData.unusualExpenses.length === 0 ? (
                  <div className="p-6 text-center bg-emerald-50/40 rounded-lg border border-emerald-200 text-xs text-emerald-800">
                    <CheckCircle2 className="w-6 h-6 mx-auto mb-1.5 text-emerald-600" />
                    <p className="font-semibold">No Unusual Expenses Observed</p>
                    <p className="mt-0.5 text-emerald-700">
                      Evaluated {unusualData.evaluatedWithBaseline} transaction(s) against historical category baselines.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {unusualData.unusualExpenses.map((item) => (
                      <div
                        key={item._id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/60"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">
                              {item.description || item.category}
                            </span>
                            <Badge variant={item.severity === 'HIGH' ? 'error' : 'warning'} size="sm">
                              {item.severity} ({item.comparisonBasis.actualMultiplier}x avg)
                            </Badge>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                              {item.observationLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">{item.explanation}</p>
                          <p className="text-[11px] text-slate-400">
                            {item.category} • {formatDate(item.date)} • Historical Avg:{' '}
                            {formatBDT(item.comparisonBasis.categoryAverage)}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-extrabold text-rose-600 tabular-nums">
                            −{formatBDT(item.amount)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default FinancialAnalysisPage;
