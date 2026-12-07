import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutGrid,
  FileText,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import CashFlowTrendChart from '../components/reports/CashFlowTrendChart.jsx';
import CategorySpendingPieChart from '../components/reports/CategorySpendingPieChart.jsx';
import BudgetAdherenceChart from '../components/reports/BudgetAdherenceChart.jsx';
import SavingsProgressChart from '../components/reports/SavingsProgressChart.jsx';
import FinancialReportStatement from '../components/reports/FinancialReportStatement.jsx';
import reportService from '../services/reportService.js';
import { formatBDT, MONTH_NAMES } from '../utils/currency.js';
import { notify } from '../utils/notify.js';

export const ReportsPage = () => {
  const now = new Date();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [timeframe, setTimeframe] = useState('6_months');
  const [isLoading, setIsLoading] = useState(true);

  const [dashboardData, setDashboardData] = useState(null);
  const [statementData, setStatementData] = useState(null);

  const yearOptions = Array.from({ length: 6 }, (_, i) => now.getFullYear() - 4 + i);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dash, stmt] = await Promise.all([
        reportService.getDashboardVisualizations({
          timeframe,
          month: selectedMonth,
          year: selectedYear,
        }),
        reportService.getFinancialStatement({
          month: selectedMonth,
          year: selectedYear,
        }),
      ]);
      setDashboardData(dash);
      setStatementData(stmt);
    } catch (err) {
      notify.error(err.message || 'Failed to load financial reports');
    } finally {
      setIsLoading(false);
    }
  }, [timeframe, selectedMonth, selectedYear]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const summary = dashboardData?.summary || {
    totalIncome: 0,
    totalExpense: 0,
    netBalance: 0,
    savingsRate: 0,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8 print:p-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Reports & Financial Statements
            </h1>
            <Badge variant="success" size="sm" dot>
              Live Data
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive visualizations for income, expenses, savings, and exportable statements
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1 shadow-subtle">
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
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <Button
            size="sm"
            variant="outline"
            iconLeft={RefreshCw}
            onClick={loadReports}
            disabled={isLoading}
            className="text-xs text-slate-600"
          >
            Refresh
          </Button>
        </div>
      </div>

      <div className="border-b border-slate-200 print:hidden">
        <nav className="flex space-x-6">
          {[
            { id: 'dashboard', label: 'Interactive Dashboard', icon: LayoutGrid },
            { id: 'statement', label: 'Financial Statement & Export', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-brand-600 text-brand-700 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {isLoading ? (
        <div className="p-16 text-center text-xs text-slate-400">
          <RefreshCw className="w-6 h-6 mx-auto mb-2 text-slate-300 animate-spin" />
          <p>Loading visual analytics and financial statements...</p>
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-subtle">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Total Income ({MONTH_NAMES[selectedMonth - 1]} {selectedYear})
                  </span>
                  <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">
                    +{formatBDT(summary.totalIncome)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-subtle">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Total Expense
                  </span>
                  <p className="text-xl font-bold text-rose-600 tabular-nums mt-1">
                    −{formatBDT(summary.totalExpense)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-subtle">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Net Cash Flow
                  </span>
                  <p
                    className={`text-xl font-bold tabular-nums mt-1 ${
                      summary.netBalance >= 0 ? 'text-slate-900' : 'text-rose-600'
                    }`}
                  >
                    {formatBDT(summary.netBalance, { showSign: true })}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-subtle">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Savings Rate
                  </span>
                  <p className="text-xl font-bold text-brand-700 tabular-nums mt-1">
                    {summary.savingsRate}%
                  </p>
                </div>
              </div>

              <Card
                title="Income vs. Expense Cash Flow"
                subtitle="Period inflow vs outflow comparison"
                action={
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                    {[
                      { id: '3_months', label: '3M' },
                      { id: '6_months', label: '6M' },
                      { id: '1_year', label: '1Y' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTimeframe(t.id)}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          timeframe === t.id
                            ? 'bg-white text-slate-900 shadow-subtle font-semibold'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                }
              >
                <CashFlowTrendChart data={dashboardData?.monthlyTrends} />
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card
                  title="Category-Wise Spending Distribution"
                  subtitle="Percentage share of expenses by category"
                >
                  <CategorySpendingPieChart data={dashboardData?.categoryBreakdown} />
                </Card>

                <Card
                  title="Budget vs. Actual Spending"
                  subtitle="Monthly planned limits vs recorded expenses"
                >
                  <BudgetAdherenceChart budgets={dashboardData?.budgetSummary?.budgets} />
                </Card>
              </div>

              <Card
                title="Savings Goals Progress"
                subtitle="Target amounts vs actual saved contributions"
              >
                <SavingsProgressChart savingsSummary={dashboardData?.savingsSummary} />
              </Card>
            </div>
          )}

          {activeTab === 'statement' && (
            <div className="space-y-6">
              <FinancialReportStatement reportData={statementData} />
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ReportsPage;
