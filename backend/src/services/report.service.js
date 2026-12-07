import mongoose from 'mongoose';
import Income from '../models/income.model.js';
import Expense from '../models/expense.model.js';
import Budget from '../models/budget.model.js';
import budgetService from './budget.service.js';
import savingsGoalService from './savingsGoal.service.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const round2 = (value) => Math.round((value || 0) * 100) / 100;

class ReportService {
  getTimeframeDates(timeframe = '6_months') {
    const now = new Date();
    let monthsBack = 6;
    if (timeframe === '3_months') monthsBack = 3;
    if (timeframe === '1_year') monthsBack = 12;
    if (timeframe === 'all') monthsBack = 24;

    const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack + 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    return { startDate, endDate };
  }

  async getDashboardVisualizations(userId, query = {}) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { timeframe = '6_months', month, year } = query;

    let startDate;
    let endDate;

    if (month && year) {
      startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    } else {
      const dates = this.getTimeframeDates(timeframe);
      startDate = dates.startDate;
      endDate = dates.endDate;
    }

    const [incomeTrends, expenseTrends, categoryAgg] = await Promise.all([
      Income.aggregate([
        { $match: { user: userObjectId, date: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: { year: { $year: '$date' }, month: { $month: '$date' } },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: { year: { $year: '$date' }, month: { $month: '$date' } },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: startDate, $lte: endDate } } },
        {
          $group: {
            _id: '$category',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
    ]);

    const trendMap = new Map();
    const cursor = new Date(startDate.getTime());
    while (cursor <= endDate) {
      const y = cursor.getUTCFullYear();
      const m = cursor.getUTCMonth() + 1;
      const key = `${y}-${m}`;
      trendMap.set(key, {
        year: y,
        month: m,
        monthLabel: `${MONTH_NAMES[m - 1]} ${y}`,
        income: 0,
        expense: 0,
        netBalance: 0,
        incomeCount: 0,
        expenseCount: 0,
      });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    for (const item of incomeTrends) {
      const key = `${item._id.year}-${item._id.month}`;
      if (trendMap.has(key)) {
        const entry = trendMap.get(key);
        entry.income = round2(item.total);
        entry.incomeCount = item.count;
      }
    }

    for (const item of expenseTrends) {
      const key = `${item._id.year}-${item._id.month}`;
      if (trendMap.has(key)) {
        const entry = trendMap.get(key);
        entry.expense = round2(item.total);
        entry.expenseCount = item.count;
      }
    }

    const monthlyTrends = Array.from(trendMap.values()).map((item) => ({
      ...item,
      netBalance: round2(item.income - item.expense),
    }));

    const totalPeriodExpense = categoryAgg.reduce((acc, c) => acc + c.totalAmount, 0);
    const categoryBreakdown = categoryAgg.map((c) => ({
      category: c._id,
      amount: round2(c.totalAmount),
      count: c.count,
      percentage: totalPeriodExpense > 0 ? Math.round((c.totalAmount / totalPeriodExpense) * 1000) / 10 : 0,
    }));

    const totalIncome = monthlyTrends.reduce((acc, m) => acc + m.income, 0);
    const totalExpense = monthlyTrends.reduce((acc, m) => acc + m.expense, 0);
    const netBalance = round2(totalIncome - totalExpense);
    const savingsRate = totalIncome > 0
      ? Math.max(0, Math.round(((totalIncome - totalExpense) / totalIncome) * 100))
      : 0;

    const now = new Date();
    const activeMonth = month || now.getUTCMonth() + 1;
    const activeYear = year || now.getUTCFullYear();

    const [budgetSummary, savingsGoalsRes] = await Promise.all([
      budgetService.getBudgetSummary(userId, { month: activeMonth, year: activeYear }),
      savingsGoalService.getGoals(userId, { limit: 100 }),
    ]);

    const goals = savingsGoalsRes.items || [];
    const totalTargetSavings = round2(goals.reduce((acc, g) => acc + (g.targetAmount || 0), 0));
    const totalSavedOverall = round2(goals.reduce((acc, g) => acc + (g.totalSaved || 0), 0));
    const savingsProgressOverall = totalTargetSavings > 0
      ? Math.min(100, Math.round((totalSavedOverall / totalTargetSavings) * 1000) / 10)
      : 0;

    return {
      timeframe,
      period: {
        startDate,
        endDate,
        activeMonth,
        activeYear,
      },
      summary: {
        totalIncome: round2(totalIncome),
        totalExpense: round2(totalExpense),
        netBalance,
        savingsRate,
        expenseRatio: totalIncome > 0 ? Math.min(100, Math.round((totalExpense / totalIncome) * 100)) : 0,
      },
      monthlyTrends,
      categoryBreakdown,
      budgetSummary,
      savingsSummary: {
        totalGoals: goals.length,
        totalTarget: totalTargetSavings,
        totalSaved: totalSavedOverall,
        progressPercentage: savingsProgressOverall,
        goals: goals.slice(0, 5),
      },
    };
  }

  async getFinancialStatement(userId, query = {}) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const now = new Date();
    const month = query.month || now.getUTCMonth() + 1;
    const year = query.year || now.getUTCFullYear();

    const periodStart = query.startDate
      ? new Date(query.startDate)
      : new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const periodEnd = query.endDate
      ? new Date(query.endDate)
      : new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const [incomes, expenses, budgets, savingsGoalsRes] = await Promise.all([
      Income.find({ user: userObjectId, date: { $gte: periodStart, $lte: periodEnd } })
        .sort({ date: -1 })
        .lean(),
      Expense.find({ user: userObjectId, date: { $gte: periodStart, $lte: periodEnd } })
        .sort({ date: -1 })
        .lean(),
      Budget.find({ user: userObjectId, month, year }).lean(),
      savingsGoalService.getGoals(userId, { limit: 100 }),
    ]);

    const totalIncome = round2(incomes.reduce((sum, i) => sum + i.amount, 0));
    const totalExpense = round2(expenses.reduce((sum, e) => sum + e.amount, 0));
    const netSavings = round2(totalIncome - totalExpense);
    const savingsRate = totalIncome > 0
      ? Math.max(0, Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10)
      : 0;

    const catExpenseMap = new Map();
    for (const exp of expenses) {
      const cur = catExpenseMap.get(exp.category) || { total: 0, count: 0 };
      cur.total += exp.amount;
      cur.count += 1;
      catExpenseMap.set(exp.category, cur);
    }

    const categoryBreakdown = Array.from(catExpenseMap.entries())
      .map(([category, data]) => ({
        category,
        amount: round2(data.total),
        count: data.count,
        percentage: totalExpense > 0 ? Math.round((data.total / totalExpense) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const catIncomeMap = new Map();
    for (const inc of incomes) {
      const cur = catIncomeMap.get(inc.category) || { total: 0, count: 0 };
      cur.total += inc.amount;
      cur.count += 1;
      catIncomeMap.set(inc.category, cur);
    }

    const incomeBreakdown = Array.from(catIncomeMap.entries())
      .map(([category, data]) => ({
        category,
        amount: round2(data.total),
        count: data.count,
        percentage: totalIncome > 0 ? Math.round((data.total / totalIncome) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const budgetPerformance = budgets.map((b) => {
      const spent = catExpenseMap.get(b.category)?.total || 0;
      const limit = b.limit;
      const utilization = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
      const remaining = round2(limit - spent);
      let status = 'NORMAL';
      if (spent > limit) status = 'EXCEEDED';
      else if (utilization >= 80) status = 'WARNING';

      return {
        category: b.category,
        limit,
        spent: round2(spent),
        remaining,
        utilization,
        status,
      };
    });

    const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
    const budgetAdherenceScore = totalBudgetLimit > 0
      ? Math.max(0, Math.round((1 - Math.max(0, totalExpense - totalBudgetLimit) / totalBudgetLimit) * 100))
      : 100;

    const savingsGoals = savingsGoalsRes.items || [];

    let financialHealthRating = 'GOOD';
    if (savingsRate >= 30 && budgetAdherenceScore >= 90) {
      financialHealthRating = 'EXCELLENT';
    } else if (netSavings < 0 || budgetAdherenceScore < 70) {
      financialHealthRating = 'NEEDS_ATTENTION';
    }

    const insights = [];
    if (netSavings < 0) {
      insights.push('Expenses exceeded income for this period. Review top spending categories to restore surplus.');
    } else if (savingsRate >= 20) {
      insights.push(`Strong savings rate of ${savingsRate}% achieved during this period.`);
    }

    const topCategory = categoryBreakdown[0];
    if (topCategory && topCategory.percentage > 35) {
      insights.push(`${topCategory.category} accounts for ${topCategory.percentage}% of total period expenses.`);
    }

    const exceededBudgets = budgetPerformance.filter((b) => b.status === 'EXCEEDED');
    if (exceededBudgets.length > 0) {
      insights.push(`${exceededBudgets.length} category budget(s) exceeded limit: ${exceededBudgets.map((b) => b.category).join(', ')}.`);
    }

    const statementTransactions = [
      ...incomes.map((i) => ({ ...i, type: 'INCOME' })),
      ...expenses.map((e) => ({ ...e, type: 'EXPENSE' })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const csvHeader = 'Date,Type,Category,Description,PaymentMethod,Amount(BDT)\n';
    const csvRows = statementTransactions.map((tx) => {
      const dateStr = new Date(tx.date).toISOString().slice(0, 10);
      const desc = `"${(tx.description || '').replace(/"/g, '""')}"`;
      const cat = `"${(tx.category || '').replace(/"/g, '""')}"`;
      const method = tx.paymentMethod || '';
      return `${dateStr},${tx.type},${cat},${desc},${method},${tx.amount}`;
    }).join('\n');
    const csvData = csvHeader + csvRows;

    return {
      reportPeriod: {
        month,
        year,
        startDate: periodStart,
        endDate: periodEnd,
        generatedAt: new Date(),
      },
      executiveSummary: {
        totalIncome,
        totalExpense,
        netSavings,
        savingsRate,
        budgetAdherenceScore,
        financialHealthRating,
      },
      categoryBreakdown,
      incomeBreakdown,
      budgetPerformance,
      savingsGoals: savingsGoals.slice(0, 10),
      insights,
      statementTransactions: statementTransactions.slice(0, 100),
      csvData,
    };
  }
}

export const reportService = new ReportService();
export default reportService;
