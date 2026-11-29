const roundCurrency = (amount) => Math.round((amount + Number.EPSILON) * 100) / 100;

export const calculateCategoryForecast = ({ spentSoFar, historicalMonthlyAverage, elapsedDays, daysInMonth, monthsWithHistory }) => {
  const actual = Math.max(0, Number(spentSoFar) || 0);
  const historyAverage = Math.max(0, Number(historicalMonthlyAverage) || 0);
  const elapsed = Math.max(1, Number(elapsedDays) || 1);
  const monthLength = Math.max(elapsed, Number(daysInMonth) || elapsed);
  const remainingDays = Math.max(0, monthLength - elapsed);
  const currentPaceProjection = (actual / elapsed) * monthLength;
  const historyWeight = Math.min(0.75, elapsed / monthLength);
  const forecast = historyAverage > 0
    ? historyAverage * (1 - historyWeight) + currentPaceProjection * historyWeight
    : currentPaceProjection;
  const predictedTotal = roundCurrency(Math.max(actual, forecast));
  const historyMonths = Math.max(0, Number(monthsWithHistory) || 0);
  const confidence = historyMonths >= 3 && elapsed >= 10
    ? 'HIGH'
    : historyMonths >= 2 && elapsed >= 7
      ? 'MEDIUM'
      : 'LOW';

  return {
    actualSpent: roundCurrency(actual),
    historicalAverageMonthly: roundCurrency(historyAverage),
    predictedTotal,
    forecastRemaining: roundCurrency(Math.max(0, predictedTotal - actual)),
    remainingDays,
    monthsWithHistory: historyMonths,
    confidence,
  };
};

export default calculateCategoryForecast;