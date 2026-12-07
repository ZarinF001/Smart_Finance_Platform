import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/user.model.js';
import Income from '../models/income.model.js';
import Expense from '../models/expense.model.js';
import Budget from '../models/budget.model.js';
import SavingsGoal from '../models/savingsGoal.model.js';
import SavingsContribution from '../models/savingsContribution.model.js';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5000/api';

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    process.exitCode = 1;
  }
}

const createHttpClient = () => {
  let cookie = '';
  const request = async (endpoint, options = {}) => {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (cookie) headers['Cookie'] = cookie;
    const fetchOpts = { ...options, headers };
    if (fetchOpts.body && typeof fetchOpts.body === 'object') {
      fetchOpts.body = JSON.stringify(fetchOpts.body);
    }
    const res = await fetch(`${BASE_URL}${endpoint}`, fetchOpts);
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await res.json().catch(() => null)
      : await res.text();
    return {
      status: res.status,
      ok: res.ok,
      contentType,
      contentDisposition: res.headers.get('content-disposition') || '',
      data,
    };
  };
  return {
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) => request(url, { method: 'POST', body }),
  };
};

async function runTests() {
  console.log('\n====================================================================');
  console.log(' 📊 MODULE 3 MEMBER 3 — DASHBOARD & FINANCIAL STATEMENTS SUITE');
  console.log('====================================================================\n');

  await connectDB();

  const ts = Date.now();
  const clientA = createHttpClient();
  const clientB = createHttpClient();
  const unauthClient = createHttpClient();

  let userAId;
  let userBId;

  try {
    const regA = await clientA.post('/auth/register', {
      name: 'M3 Member3 UserA',
      email: `m3_m3_a_${ts}@example.com`,
      password: 'Password123!',
    });
    const regB = await clientB.post('/auth/register', {
      name: 'M3 Member3 UserB',
      email: `m3_m3_b_${ts}@example.com`,
      password: 'Password123!',
    });
    userAId = regA.data?.data?.user?._id;
    userBId = regB.data?.data?.user?._id;
    assert(regA.status === 201 && regB.status === 201, 'Test users registered');

    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;

    await Income.create({
      user: userAId,
      amount: 30000,
      category: 'Salary',
      date: new Date(Date.UTC(year, month - 1, 2)),
      description: 'Monthly salary',
    });

    await Expense.create([
      {
        user: userAId,
        amount: 4500,
        category: 'Food & Dining',
        paymentMethod: 'cash',
        date: new Date(Date.UTC(year, month - 1, 4)),
        description: 'Groceries',
      },
      {
        user: userAId,
        amount: 2500,
        category: 'Transportation',
        paymentMethod: 'mobile_payment',
        date: new Date(Date.UTC(year, month - 1, 6)),
        description: 'Commute pass',
      },
    ]);

    await Budget.create({
      user: userAId,
      category: 'Food & Dining',
      limit: 6000,
      month,
      year,
    });

    const goal = await SavingsGoal.create({
      user: userAId,
      name: 'Emergency Fund',
      targetAmount: 20000,
      deadline: new Date(Date.UTC(year + 1, 0, 1)),
      description: 'Reserve',
    });

    await SavingsContribution.create({
      goal: goal._id,
      user: userAId,
      amount: 5000,
      date: new Date(Date.UTC(year, month - 1, 5)),
      description: 'Initial deposit',
    });

    console.log('\n📌 1. Auth & Validation Checks:');
    const unauthDash = await unauthClient.get('/reports/dashboard');
    assert(unauthDash.status === 401, 'Unauthenticated /reports/dashboard returns 401');

    const badMonth = await clientA.get('/reports/statement?month=13&year=2025');
    assert(badMonth.status === 400, 'Invalid month=13 rejected with 400');

    const badFormat = await clientA.get('/reports/statement?format=xml');
    assert(badFormat.status === 400, 'Unsupported format=xml rejected with 400');

    console.log('\n📌 2. Interactive Dashboard Visualizations (GET /api/reports/dashboard):');
    const dashRes = await clientA.get('/reports/dashboard?timeframe=6_months');
    const dash = dashRes.data?.data;
    assert(dashRes.status === 200, 'Dashboard endpoint returns 200');
    assert(dash?.summary?.totalIncome === 30000, `Total income matches 30000 (got ${dash?.summary?.totalIncome})`);
    assert(dash?.summary?.totalExpense === 7000, `Total expense matches 7000 (got ${dash?.summary?.totalExpense})`);
    assert(dash?.summary?.netBalance === 23000, `Net balance matches 23000 (got ${dash?.summary?.netBalance})`);
    assert(Array.isArray(dash?.monthlyTrends) && dash.monthlyTrends.length === 6, 'Returns 6 monthly cash flow intervals');
    assert(Array.isArray(dash?.categoryBreakdown) && dash.categoryBreakdown.length === 2, 'Returns category-wise spending distribution');
    assert(dash?.budgetSummary?.totalBudgets === 1, 'Includes monthly budget summary');
    assert(dash?.savingsSummary?.totalSaved === 5000 && dash?.savingsSummary?.totalTarget === 20000, 'Includes savings goals progress summary');

    console.log('\n📌 3. Financial Statement & Export (GET /api/reports/statement):');
    const stmtRes = await clientA.get(`/reports/statement?month=${month}&year=${year}`);
    const stmt = stmtRes.data?.data;
    assert(stmtRes.status === 200, 'Statement JSON endpoint returns 200');
    assert(stmt?.executiveSummary?.totalIncome === 30000 && stmt?.executiveSummary?.totalExpense === 7000, 'Executive summary totals accurate');
    assert(Array.isArray(stmt?.categoryBreakdown) && stmt.categoryBreakdown.length === 2, 'Statement includes category breakdown');
    assert(Array.isArray(stmt?.budgetPerformance) && stmt.budgetPerformance.length === 1, 'Statement includes budget performance');
    assert(Array.isArray(stmt?.savingsGoals) && stmt.savingsGoals.length === 1, 'Statement includes savings goals');
    assert(Array.isArray(stmt?.insights) && stmt.insights.length >= 1, 'Statement includes financial insights');
    assert(Array.isArray(stmt?.statementTransactions) && stmt.statementTransactions.length === 3, 'Statement includes chronological transactions');
    assert(typeof stmt?.csvData === 'string' && stmt.csvData.startsWith('Date,Type,Category'), 'Statement generates CSV payload');

    const csvRes = await clientA.get(`/reports/statement?month=${month}&year=${year}&format=csv`);
    assert(csvRes.status === 200 && csvRes.contentType.includes('text/csv'), 'CSV export returns HTTP 200 text/csv');
    assert(csvRes.contentDisposition.includes('.csv'), 'CSV export includes attachment filename header');

    console.log('\n📌 4. User Isolation:');
    const userBStmt = await clientB.get(`/reports/statement?month=${month}&year=${year}`);
    assert(
      userBStmt.status === 200 &&
      userBStmt.data?.data?.executiveSummary?.totalIncome === 0 &&
      userBStmt.data?.data?.statementTransactions?.length === 0,
      'User B cannot see any of User A statement data'
    );
  } finally {
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await Promise.all([
        User.deleteMany({ _id: { $in: ids } }),
        Income.deleteMany({ user: { $in: ids } }),
        Expense.deleteMany({ user: { $in: ids } }),
        Budget.deleteMany({ user: { $in: ids } }),
        SavingsGoal.deleteMany({ user: { $in: ids } }),
        SavingsContribution.deleteMany({ user: { $in: ids } }),
      ]);
    }
    await disconnectDB();
  }

  console.log('\n====================================================================');
  console.log(`🎉 MODULE 3 MEMBER 3 TEST SUMMARY: ${passed} / ${total} PASSING`);
  console.log('====================================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('💥 Verification failed:', err);
  process.exit(1);
});
