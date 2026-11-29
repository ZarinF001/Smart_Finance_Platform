import mongoose from 'mongoose';
import Budget from '../models/budget.model.js';
import Expense from '../models/expense.model.js';
import { calculateCategoryForecast } from '../utils/forecast.js';

const monthKey = (year, month) => `${year}-${String(month).padStart(2, '0')}`;

class ForecastService {
  async getMonthlyForecast(userId, referenceDate = new Date()) {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const year = referenceDate.getUTCFullYear();
    const month = referenceDate.getUTCMonth() + 1;
    const nextMonth = new Date(Date.UTC(year, month, 1));
    const historyStart = new Date(Date.UTC(year, month - 4, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const elapsedDays = Math.min(daysInMonth, Math.max(1, referenceDate.getUTCDate()));

    const [expenseTotals, budgets] = await Promise.all([
      Expense.aggregate([
        { $match: { user: userObjectId, date: { $gte: historyStart, $lte: referenceDate, $lt: nextMonth } } },
        {
          $group: {
            _id: {
              category: { $toLower: '$category' },
              year: { $year: '$date' },
              month: { $month: '$date' },
            },
            category: { $first: '$category' },
            total: { $sum: '$amount' },
          },
        },
      ]),
      Budget.find({ user: userObjectId, month, year }).lean(),
    ]);

    const categories = new Map();
    for (const row of expenseTotals) {
      const key = row._id.category;
      if (!categories.has(key)) categories.set(key, { category: row.category, monthlyTotals: new Map() });
      categories.get(key).monthlyTotals.set(monthKey(row._id.year, row._id.month), row.total);
    }
    for (const budget of budgets) {
      const key = budget.category.trim().toLowerCase();
      if (!categories.has(key)) categories.set(key, { category: budget.category, monthlyTotals: new Map() });
    }

    const previousMonths = Array.from({ length: 3 }, (_, index) => {
      const date = new Date(Date.UTC(year, month - 4 + index, 1));
      return monthKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
    });

    const categoryForecasts = Array.from(categories.entries()).map(([key, data]) => {
      const currentSpent = data.monthlyTotals.get(monthKey(year, month)) || 0;
      const historicalMonthlyAverage = previousMonths.reduce(
        (sum, historyMonth) => sum + (data.monthlyTotals.get(historyMonth) || 0), 0
      ) / previousMonths.length;
      const monthsWithHistory = previousMonths.filter(
        (historyMonth) => (data.monthlyTotals.get(historyMonth) || 0) > 0
      ).length;
      const budget = budgets.find((entry) => entry.category.trim().toLowerCase() === key);
      const metrics = calculateCategoryForecast({
        spentSoFar: currentSpent,
        historicalMonthlyAverage,
        elapsedDays,
        daysInMonth,
        monthsWithHistory,
      });
      return {
        category: data.category,
        ...metrics,
        budgetLimit: budget?.limit || 0,
        projectedOverBudget: Boolean(budget && metrics.predictedTotal > budget.limit),
      };
    }).sort((a, b) => b.predictedTotal - a.predictedTotal);

    const totals = categoryForecasts.reduce((sum, item) => ({
      actualSpent: sum.actualSpent + item.actualSpent,
      predictedTotal: sum.predictedTotal + item.predictedTotal,
      forecastRemaining: sum.forecastRemaining + item.forecastRemaining,
      budgetLimit: sum.budgetLimit + item.budgetLimit,
    }), { actualSpent: 0, predictedTotal: 0, forecastRemaining: 0, budgetLimit: 0 });

    return {
      month,
      year,
      elapsedDays,
      daysInMonth,
      ...Object.fromEntries(Object.entries(totals).map(([key, value]) => [
        key,
        Math.round((value + Number.EPSILON) * 100) / 100,
      ])),
      categories: categoryForecasts,
      note: 'Forecast is an estimate based on recent spending, not a guarantee.',
    };
  }
}

export const forecastService = new ForecastService();
export default forecastService;