import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCategoryForecast } from '../utils/forecast.js';
import { assistantChatSchema, assistantConfirmSchema } from '../validations/assistant.validation.js';

test('projects from current spending pace when there is no history', () => {
  const forecast = calculateCategoryForecast({
    spentSoFar: 100,
    historicalMonthlyAverage: 0,
    elapsedDays: 10,
    daysInMonth: 30,
    monthsWithHistory: 0,
  });
  assert.equal(forecast.predictedTotal, 300);
  assert.equal(forecast.forecastRemaining, 200);
  assert.equal(forecast.confidence, 'LOW');
});

test('blends recent average and current pace', () => {
  const forecast = calculateCategoryForecast({
    spentSoFar: 100,
    historicalMonthlyAverage: 200,
    elapsedDays: 10,
    daysInMonth: 30,
    monthsWithHistory: 3,
  });
  assert.equal(forecast.predictedTotal, 233.33);
  assert.equal(forecast.confidence, 'HIGH');
});

test('never forecasts below spending already recorded', () => {
  const forecast = calculateCategoryForecast({
    spentSoFar: 900,
    historicalMonthlyAverage: 100,
    elapsedDays: 28,
    daysInMonth: 30,
    monthsWithHistory: 3,
  });
  assert.equal(forecast.predictedTotal, 900);
  assert.equal(forecast.forecastRemaining, 0);
  assert.equal(forecast.confidence, 'HIGH');
});

test('handles a zero-spend category without producing invalid values', () => {
  const forecast = calculateCategoryForecast({
    spentSoFar: 0,
    historicalMonthlyAverage: 0,
    elapsedDays: 1,
    daysInMonth: 31,
    monthsWithHistory: 0,
  });
  assert.equal(forecast.predictedTotal, 0);
  assert.equal(forecast.forecastRemaining, 0);
});
test('requires explicit consent before AI chat', () => {
  assert.equal(assistantChatSchema.safeParse({ message: 'Forecast?', dataUseConsent: false }).success, false);
});

test('accepts a confirmed supported transaction draft only', () => {
  const valid = assistantConfirmSchema.safeParse({
    type: 'EXPENSE',
    data: { amount: 500, category: 'Food & Dining', paymentMethod: 'cash' },
    dataUseConsent: true,
  });
  const invalidMethod = assistantConfirmSchema.safeParse({
    type: 'EXPENSE',
    data: { amount: 500, category: 'Food & Dining', paymentMethod: 'card' },
    dataUseConsent: true,
  });
  assert.equal(valid.success, true);
  assert.equal(invalidMethod.success, false);
});