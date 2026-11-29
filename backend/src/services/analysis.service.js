import mongoose from 'mongoose';
import Income from '../models/income.model.js';
import Expense from '../models/expense.model.js';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

const round2 = (value) => Math.round((value || 0) * 100) / 100;

const getMonthBounds = (year, month) => ({
  start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
  end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
});

const getPreviousMonth = (year, month) => {
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
};

class AnalysisService {
  async getSpendingPatterns(userId, { month, year }) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { start: monthStart, end: monthEnd } = getMonthBounds(year, month);
    const prev = getPreviousMonth(year, month);
    const { start: prevStart, end: prevEnd } = getMonthBounds(prev.year, prev.month);

    const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
    const prevYearStart = new Date(Date.UTC(year - 1, 0, 1, 0, 0, 0, 0));
    const prevYearEnd = new Date(Date.UTC(year - 1, 11, 31, 23, 59, 59, 999));

    const lookbackStart = new Date(Date.UTC(year, month - 6, 1, 0, 0, 0, 0));

    const [
      monthlyAgg,
      prevYearAgg,
      selectedMonthAgg,
      prevMonthAgg,
      dayOfWeekAgg,
      recentExpenses,
    ] = await Promise.all([
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: yearStart, $lte: yearEnd } } },
        {
          $group: {
            _id: { $month: '$date' },
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: prevYearStart, $lte: prevYearEnd } } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, transactionCount: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, transactionCount: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: prevStart, $lte: prevEnd } } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, transactionCount: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        {
          $group: {
            _id: { $dayOfWeek: '$date' },
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Expense.find({ user: userObjectId, date: { $gte: lookbackStart, $lte: monthEnd } })
        .sort({ date: -1 })
        .lean(),
    ]);

    const monthlyMap = new Map(monthlyAgg.map((m) => [m._id, m]));
    const monthlyTrends = MONTH_NAMES.map((label, idx) => {
      const mNum = idx + 1;
      const found = monthlyMap.get(mNum);
      return {
        month: mNum,
        monthLabel: label,
        totalAmount: round2(found?.totalAmount || 0),
        transactionCount: found?.transactionCount || 0,
      };
    });

    const selectedYearTotal = round2(monthlyTrends.reduce((sum, m) => sum + m.totalAmount, 0));
    const previousYearTotal = round2(prevYearAgg[0]?.totalAmount || 0);
    const activeMonthsInYear = monthlyTrends.filter((m) => m.transactionCount > 0).length;
    const yearlyMonthlyAverage = activeMonthsInYear > 0 ? round2(selectedYearTotal / activeMonthsInYear) : 0;

    const selectedMonthTotal = round2(selectedMonthAgg[0]?.totalAmount || 0);
    const selectedMonthCount = selectedMonthAgg[0]?.transactionCount || 0;
    const previousMonthTotal = round2(prevMonthAgg[0]?.totalAmount || 0);

    const monthOverMonthChangePercent = previousMonthTotal > 0
      ? round2(((selectedMonthTotal - previousMonthTotal) / previousMonthTotal) * 100)
      : null;

    const yearOverYearChangePercent = previousYearTotal > 0
      ? round2(((selectedYearTotal - previousYearTotal) / previousYearTotal) * 100)
      : null;

    const dayDistribution = DAY_NAMES.map((day, idx) => {
      const found = dayOfWeekAgg.find((d) => d._id === idx + 1);
      const totalAmount = round2(found?.totalAmount || 0);
      return {
        day,
        totalAmount,
        transactionCount: found?.transactionCount || 0,
        percentage: selectedMonthTotal > 0 ? round2((totalAmount / selectedMonthTotal) * 100) : 0,
      };
    });

    const peakDay = [...dayDistribution].sort((a, b) => b.totalAmount - a.totalAmount)[0];

    const patternGroups = new Map();
    for (const exp of recentExpenses) {
      const key = exp.category;
      const monthKey = `${new Date(exp.date).getUTCFullYear()}-${new Date(exp.date).getUTCMonth() + 1}`;
      if (!patternGroups.has(key)) {
        patternGroups.set(key, { category: exp.category, months: new Set(), amounts: [] });
      }
      const grp = patternGroups.get(key);
      grp.months.add(monthKey);
      grp.amounts.push(exp.amount);
    }

    const recurringPatterns = [];
    for (const grp of patternGroups.values()) {
      if (grp.months.size >= 2 && grp.amounts.length >= 2) {
        const mean = grp.amounts.reduce((s, a) => s + a, 0) / grp.amounts.length;
        const variance = grp.amounts.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / grp.amounts.length;
        const stdDev = Math.sqrt(variance);
        const cv = mean > 0 ? stdDev / mean : 1;
        if (cv <= 0.5) {
          recurringPatterns.push({
            category: grp.category,
            monthsObserved: grp.months.size,
            occurrences: grp.amounts.length,
            averageAmount: round2(mean),
            consistency: cv <= 0.2 ? 'HIGH' : 'MODERATE',
          });
        }
      }
    }
    recurringPatterns.sort((a, b) => b.monthsObserved - a.monthsObserved || b.averageAmount - a.averageAmount);

    const insights = [];
    if (selectedMonthCount === 0 && selectedYearTotal === 0) {
      insights.push('No historical expense records found for the selected period.');
    } else {
      if (monthOverMonthChangePercent !== null) {
        const direction = monthOverMonthChangePercent > 0 ? 'higher' : 'lower';
        insights.push(
          `Spending in ${MONTH_NAMES[month - 1]} ${year} is ${Math.abs(monthOverMonthChangePercent)}% ${direction} than ${MONTH_NAMES[prev.month - 1]} ${prev.year}.`
        );
      }
      if (peakDay && peakDay.totalAmount > 0) {
        insights.push(
          `${peakDay.day} was your highest-spending day in ${MONTH_NAMES[month - 1]} ${year} (${peakDay.percentage}% of monthly expenses).`
        );
      }
      if (recurringPatterns.length > 0) {
        insights.push(
          `Identified ${recurringPatterns.length} recurring spending ${recurringPatterns.length === 1 ? 'category' : 'categories'} across recent months.`
        );
      }
    }

    return {
      period: { month, year, monthLabel: MONTH_NAMES[month - 1] },
      hasData: selectedMonthCount > 0 || selectedYearTotal > 0,
      monthlyTrends,
      comparisons: {
        selectedMonthTotal,
        selectedMonthCount,
        previousMonthTotal,
        previousMonthLabel: `${MONTH_NAMES[prev.month - 1]} ${prev.year}`,
        monthOverMonthChangePercent,
        selectedYearTotal,
        previousYearTotal,
        yearlyMonthlyAverage,
        yearOverYearChangePercent,
      },
      dayDistribution,
      recurringPatterns,
      insights,
    };
  }

  async getUnusualExpenses(userId, { month, year, threshold = 2.0 }) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { start: monthStart, end: monthEnd } = getMonthBounds(year, month);

    const [categoryStats, periodExpenses] = await Promise.all([
      Expense.aggregate([
        { $match: { user: userObjectId } },
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            amounts: { $push: '$amount' },
          },
        },
      ]),
      Expense.find({
        user: userObjectId,
        date: { $gte: monthStart, $lte: monthEnd },
      })
        .sort({ date: -1 })
        .lean(),
    ]);

    const baselineMap = new Map();
    const insufficientHistoryCategories = [];

    for (const stat of categoryStats) {
      const count = stat.count;
      const mean = stat.totalAmount / count;
      const variance = stat.amounts.reduce((acc, a) => acc + Math.pow(a - mean, 2), 0) / count;
      const stdDev = Math.sqrt(variance);

      const entry = {
        category: stat._id,
        count,
        mean: round2(mean),
        stdDev: round2(stdDev),
      };
      baselineMap.set(stat._id.toLowerCase(), entry);

      if (count < 3) {
        insufficientHistoryCategories.push(stat._id);
      }
    }

    const unusualExpenses = [];
    let evaluatedWithBaseline = 0;

    for (const exp of periodExpenses) {
      const baseline = baselineMap.get(exp.category.toLowerCase());
      if (!baseline || baseline.count < 3 || baseline.mean <= 0) {
        continue;
      }

      evaluatedWithBaseline += 1;
      const multiplier = exp.amount / baseline.mean;
      const exceedsRatio = multiplier >= threshold;
      const exceedsDeviation = baseline.stdDev > 0
        ? exp.amount > baseline.mean + 1.5 * baseline.stdDev
        : exp.amount >= baseline.mean * Math.max(threshold, 2.5);

      if (exceedsRatio && exceedsDeviation) {
        const percentAbove = Math.round((multiplier - 1) * 100);
        const severity = multiplier >= 3.0 ? 'HIGH' : 'MODERATE';

        unusualExpenses.push({
          _id: exp._id,
          amount: exp.amount,
          category: exp.category,
          date: exp.date,
          description: exp.description || '',
          paymentMethod: exp.paymentMethod,
          severity,
          observationLabel: 'System-detected observation (not confirmed fraud)',
          comparisonBasis: {
            categoryAverage: baseline.mean,
            categoryStdDev: baseline.stdDev,
            baselineTransactionCount: baseline.count,
            thresholdMultiplier: threshold,
            actualMultiplier: Math.round(multiplier * 10) / 10,
            percentAboveAverage: percentAbove,
          },
          explanation: `Amount (৳${exp.amount.toLocaleString()}) is ${percentAbove}% above your historical ${exp.category} average of ৳${baseline.mean.toLocaleString()} across ${baseline.count} recorded transactions.`,
        });
      }
    }

    unusualExpenses.sort((a, b) => b.comparisonBasis.actualMultiplier - a.comparisonBasis.actualMultiplier);

    return {
      period: { month, year, monthLabel: MONTH_NAMES[month - 1] },
      threshold,
      hasPeriodTransactions: periodExpenses.length > 0,
      hasSufficientHistory: evaluatedWithBaseline > 0,
      totalPeriodTransactions: periodExpenses.length,
      evaluatedWithBaseline,
      totalFlagged: unusualExpenses.length,
      insufficientHistoryCategories,
      observationDisclaimer: 'Flagged items are statistical system-detected observations based on your historical averages, not confirmed fraud.',
      unusualExpenses,
    };
  }

  async getTopCategories(userId, { month, year }) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { start: monthStart, end: monthEnd } = getMonthBounds(year, month);
    const prev = getPreviousMonth(year, month);
    const { start: prevStart, end: prevEnd } = getMonthBounds(prev.year, prev.month);

    const [currentAgg, prevAgg] = await Promise.all([
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        {
          $group: {
            _id: '$category',
            totalAmount: { $sum: '$amount' },
            transactionCount: { $sum: 1 },
            averageAmount: { $avg: '$amount' },
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: prevStart, $lte: prevEnd } } },
        {
          $group: {
            _id: '$category',
            totalAmount: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    const totalExpense = round2(currentAgg.reduce((sum, c) => sum + c.totalAmount, 0));
    const prevMap = new Map(prevAgg.map((c) => [c._id.toLowerCase(), round2(c.totalAmount)]));

    const categories = currentAgg.map((c, index) => {
      const amount = round2(c.totalAmount);
      const previousAmount = prevMap.get(c._id.toLowerCase()) || 0;
      const changeAmount = round2(amount - previousAmount);
      const changePercent = previousAmount > 0
        ? round2(((amount - previousAmount) / previousAmount) * 100)
        : null;

      return {
        rank: index + 1,
        category: c._id,
        totalAmount: amount,
        transactionCount: c.transactionCount,
        averageAmount: round2(c.averageAmount),
        percentageShare: totalExpense > 0 ? round2((amount / totalExpense) * 100) : 0,
        previousMonthAmount: previousAmount,
        changeAmount,
        changePercent,
      };
    });

    return {
      period: { month, year, monthLabel: MONTH_NAMES[month - 1] },
      hasData: categories.length > 0,
      totalExpense,
      totalCategories: categories.length,
      highestCategory: categories[0] || null,
      topCategories: categories.slice(0, 5),
      categories,
    };
  }

  async getFinancialHealthSummary(userId, { month, year }) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { start: monthStart, end: monthEnd } = getMonthBounds(year, month);
    const prev = getPreviousMonth(year, month);
    const { start: prevStart, end: prevEnd } = getMonthBounds(prev.year, prev.month);

    const [
      currIncomeAgg,
      currExpenseAgg,
      prevIncomeAgg,
      prevExpenseAgg,
      topCategoryAgg,
    ] = await Promise.all([
      Income.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Income.aggregate([
        { $match: { user: userObjectId, date: { $gte: prevStart, $lte: prevEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: prevStart, $lte: prevEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
        { $limit: 1 },
      ]),
    ]);

    const totalIncome = round2(currIncomeAgg[0]?.total || 0);
    const incomeCount = currIncomeAgg[0]?.count || 0;
    const totalExpense = round2(currExpenseAgg[0]?.total || 0);
    const expenseCount = currExpenseAgg[0]?.count || 0;
    const netBalance = round2(totalIncome - totalExpense);

    const previousIncome = round2(prevIncomeAgg[0]?.total || 0);
    const previousExpense = round2(prevExpenseAgg[0]?.total || 0);

    const hasData = incomeCount > 0 || expenseCount > 0;
    const hasSufficientSavingsRateData = totalIncome > 0;

    const savingsRate = hasSufficientSavingsRateData
      ? round2(((totalIncome - totalExpense) / totalIncome) * 100)
      : null;

    const expenseToIncomeRatio = hasSufficientSavingsRateData
      ? round2((totalExpense / totalIncome) * 100)
      : null;

    const incomeChangePercent = previousIncome > 0
      ? round2(((totalIncome - previousIncome) / previousIncome) * 100)
      : null;

    const expenseChangePercent = previousExpense > 0
      ? round2(((totalExpense - previousExpense) / previousExpense) * 100)
      : null;

    let healthStatus = 'NO_DATA';
    if (hasData) {
      if (netBalance < 0) {
        healthStatus = 'NEEDS_ATTENTION';
      } else if (savingsRate !== null && savingsRate >= 20) {
        healthStatus = 'STRONG';
      } else {
        healthStatus = 'STABLE';
      }
    }

    const observations = [];
    const recommendations = [];

    if (!hasData) {
      observations.push({
        type: 'NEUTRAL',
        text: `No income or expense transactions were recorded in ${MONTH_NAMES[month - 1]} ${year}.`,
      });
    } else {
      if (netBalance > 0) {
        observations.push({
          type: 'POSITIVE',
          text: `Positive net balance of ৳${netBalance.toLocaleString()} achieved in ${MONTH_NAMES[month - 1]} ${year}.`,
        });
      } else if (netBalance < 0) {
        observations.push({
          type: 'NEGATIVE',
          text: `Spending exceeded income by ৳${Math.abs(netBalance).toLocaleString()} in ${MONTH_NAMES[month - 1]} ${year}.`,
        });
        recommendations.push('Review your highest-spending categories to bring monthly expenses below total income.');
      }

      if (savingsRate !== null) {
        if (savingsRate >= 20) {
          observations.push({
            type: 'POSITIVE',
            text: `Healthy savings rate of ${savingsRate}% (above the 20% benchmark).`,
          });
        } else if (savingsRate >= 0) {
          observations.push({
            type: 'NEUTRAL',
            text: `Savings rate is ${savingsRate}%. Increasing it toward 20% strengthens financial resilience.`,
          });
          recommendations.push('Consider setting aside a fixed portion of income at the start of the month.');
        }
      } else if (totalExpense > 0) {
        observations.push({
          type: 'NEUTRAL',
          text: 'Savings rate could not be calculated because no income was recorded for this month.',
        });
      }

      if (expenseChangePercent !== null) {
        if (expenseChangePercent < 0) {
          observations.push({
            type: 'POSITIVE',
            text: `Expenses decreased by ${Math.abs(expenseChangePercent)}% compared to ${MONTH_NAMES[prev.month - 1]} ${prev.year}.`,
          });
        } else if (expenseChangePercent > 15) {
          observations.push({
            type: 'NEGATIVE',
            text: `Expenses increased by ${expenseChangePercent}% compared to ${MONTH_NAMES[prev.month - 1]} ${prev.year}.`,
          });
        }
      }

      if (topCategoryAgg[0] && totalExpense > 0) {
        const topShare = round2((topCategoryAgg[0].total / totalExpense) * 100);
        if (topShare >= 40) {
          recommendations.push(
            `${topCategoryAgg[0]._id} accounts for ${topShare}% of your monthly spending. Monitoring this category can unlock the largest savings.`
          );
        }
      }
    }

    return {
      period: { month, year, monthLabel: MONTH_NAMES[month - 1] },
      hasData,
      healthStatus,
      metrics: {
        totalIncome,
        totalExpense,
        netBalance,
        savingsRate,
        expenseToIncomeRatio,
        incomeTransactionCount: incomeCount,
        expenseTransactionCount: expenseCount,
        previousMonthIncome: previousIncome,
        previousMonthExpense: previousExpense,
        incomeChangePercent,
        expenseChangePercent,
      },
      observations,
      recommendations,
    };
  }
}

export const analysisService = new AnalysisService();
export default analysisService;
