import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/user.model.js';
import Income from '../models/income.model.js';
import Expense from '../models/expense.model.js';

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
    const data = await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
  };
  return {
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) => request(url, { method: 'POST', body }),
  };
};

async function runTests() {
  console.log('\n====================================================================');
  console.log(' 🧠 MODULE 3 MEMBER 1 — FINANCIAL ANALYSIS VERIFICATION SUITE');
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
      name: 'M3 Member1 UserA',
      email: `m3_m1_a_${ts}@example.com`,
      password: 'Password123!',
    });
    const regB = await clientB.post('/auth/register', {
      name: 'M3 Member1 UserB',
      email: `m3_m1_b_${ts}@example.com`,
      password: 'Password123!',
    });
    userAId = regA.data?.data?.user?._id;
    userBId = regB.data?.data?.user?._id;

    assert(regA.status === 201 && regB.status === 201, 'Test users registered');

    await Income.create([
      { user: userAId, amount: 50000, category: 'Salary', date: new Date(Date.UTC(2025, 4, 2)), description: 'May salary' },
      { user: userAId, amount: 40000, category: 'Salary', date: new Date(Date.UTC(2025, 3, 2)), description: 'April salary' },
    ]);

    await Expense.create([
      { user: userAId, amount: 15000, category: 'Housing', paymentMethod: 'bank_transfer', date: new Date(Date.UTC(2025, 2, 1)), description: 'March rent' },
      { user: userAId, amount: 15000, category: 'Housing', paymentMethod: 'bank_transfer', date: new Date(Date.UTC(2025, 3, 1)), description: 'April rent' },
      { user: userAId, amount: 15000, category: 'Housing', paymentMethod: 'bank_transfer', date: new Date(Date.UTC(2025, 4, 1)), description: 'May rent' },
      { user: userAId, amount: 500, category: 'Food & Dining', paymentMethod: 'cash', date: new Date(Date.UTC(2025, 3, 5)), description: 'Lunch' },
      { user: userAId, amount: 600, category: 'Food & Dining', paymentMethod: 'cash', date: new Date(Date.UTC(2025, 3, 12)), description: 'Dinner' },
      { user: userAId, amount: 550, category: 'Food & Dining', paymentMethod: 'cash', date: new Date(Date.UTC(2025, 4, 4)), description: 'Groceries' },
      { user: userAId, amount: 4500, category: 'Food & Dining', paymentMethod: 'credit_card', date: new Date(Date.UTC(2025, 4, 15)), description: 'Large family banquet' },
      { user: userAId, amount: 2500, category: 'Shopping', paymentMethod: 'credit_card', date: new Date(Date.UTC(2025, 4, 18)), description: 'New shoes' },
      { user: userAId, amount: 12000, category: 'Housing', paymentMethod: 'bank_transfer', date: new Date(Date.UTC(2024, 4, 1)), description: 'May 2024 rent' },
    ]);

    console.log('\n📌 1. Auth & Validation Checks:');
    const unauthRes = await unauthClient.get('/analysis/patterns?month=5&year=2025');
    assert(unauthRes.status === 401, 'Unauthenticated request rejected with 401');

    const badMonth = await clientA.get('/analysis/patterns?month=13&year=2025');
    assert(badMonth.status === 400, 'Invalid month=13 rejected with 400');

    const badYear = await clientA.get('/analysis/health-summary?month=5&year=1800');
    assert(badYear.status === 400, 'Invalid year=1800 rejected with 400');

    const badThreshold = await clientA.get('/analysis/unusual-expenses?month=5&year=2025&threshold=99');
    assert(badThreshold.status === 400, 'Invalid threshold=99 rejected with 400');

    console.log('\n📌 2. Requirement 1 — Historical Spending Pattern Analysis:');
    const patRes = await clientA.get('/analysis/patterns?month=5&year=2025');
    const pat = patRes.data?.data;
    assert(patRes.status === 200 && pat?.hasData === true, 'Patterns returned for May 2025');
    assert(Array.isArray(pat.monthlyTrends) && pat.monthlyTrends.length === 12, '12-month trend array returned for 2025');
    assert(pat.comparisons.selectedMonthTotal === 22550, `Selected month total accurate (expected 22550, got ${pat.comparisons.selectedMonthTotal})`);
    assert(pat.comparisons.previousMonthTotal === 16100, `Previous month total accurate (expected 16100, got ${pat.comparisons.previousMonthTotal})`);
    assert(pat.comparisons.previousYearTotal === 12000, `Previous year (2024) total accurate (expected 12000, got ${pat.comparisons.previousYearTotal})`);
    assert(Array.isArray(pat.recurringPatterns) && pat.recurringPatterns.some((r) => r.category === 'Housing'), 'Recurring pattern identified for Housing across multiple months');

    console.log('\n📌 3. Requirement 2 — Unusual Expense Detection:');
    const unuRes = await clientA.get('/analysis/unusual-expenses?month=5&year=2025&threshold=2.0');
    const unu = unuRes.data?.data;
    assert(unuRes.status === 200, 'Unusual expenses endpoint returns 200');
    assert(unu.totalFlagged === 1, `Flags exactly 1 unusual expense (got ${unu.totalFlagged})`);
    assert(unu.unusualExpenses[0]?.amount === 4500 && unu.unusualExpenses[0]?.category === 'Food & Dining', 'Correctly flags ৳4,500 Food & Dining expense');
    assert(!unu.unusualExpenses.some((e) => e.category === 'Housing'), 'Does NOT falsely flag consistent large ৳15,000 Housing rent');
    assert(unu.insufficientHistoryCategories.includes('Shopping'), 'Gracefully marks Shopping (<3 records) as insufficient history');
    assert(unu.unusualExpenses[0]?.observationLabel.includes('not confirmed fraud'), 'Labels unusual expense as system-detected observation, not confirmed fraud');

    console.log('\n📌 4. Requirement 3 — Top Spending Category Analysis:');
    const topRes = await clientA.get('/analysis/top-categories?month=5&year=2025');
    const top = topRes.data?.data;
    assert(topRes.status === 200 && top.highestCategory?.category === 'Housing', 'Ranks Housing (#1) as highest spending category');
    assert(top.categories.length === 3 && top.categories[1].category === 'Food & Dining', 'Ranks Food & Dining (#2) accurately');
    assert(top.totalExpense === 22550, 'Category totals sum to 22550');

    console.log('\n📌 5. Requirement 4 — Financial Health Summaries:');
    const healthRes = await clientA.get('/analysis/health-summary?month=5&year=2025');
    const health = healthRes.data?.data;
    assert(healthRes.status === 200 && health.metrics.totalIncome === 50000, 'Health summary totalIncome = 50000');
    assert(health.metrics.totalExpense === 22550, 'Health summary totalExpense = 22550');
    assert(health.metrics.netBalance === 27450, 'Health summary netBalance = 27450');
    assert(health.metrics.savingsRate === 54.9, `Health summary savingsRate = 54.9% (got ${health.metrics.savingsRate})`);
    assert(Array.isArray(health.observations) && Array.isArray(health.recommendations), 'Clearly separates calculated metrics from observations & recommendations');

    console.log('\n📌 6. Empty Month & User Isolation:');
    const emptyRes = await clientA.get('/analysis/health-summary?month=1&year=2020');
    assert(emptyRes.status === 200 && emptyRes.data?.data?.hasData === false && emptyRes.data?.data?.healthStatus === 'NO_DATA', 'Empty month (Jan 2020) handled gracefully with NO_DATA');

    const userBHealth = await clientB.get('/analysis/health-summary?month=5&year=2025');
    assert(userBHealth.status === 200 && userBHealth.data?.data?.hasData === false, 'User B cannot see any of User A financial records');
  } finally {
    const ids = [userAId, userBId].filter(Boolean);
    if (ids.length > 0) {
      await Promise.all([
        User.deleteMany({ _id: { $in: ids } }),
        Income.deleteMany({ user: { $in: ids } }),
        Expense.deleteMany({ user: { $in: ids } }),
      ]);
    }
    await disconnectDB();
  }

  console.log('\n====================================================================');
  console.log(`🎉 MODULE 3 MEMBER 1 TEST SUMMARY: ${passed} / ${total} PASSING`);
  console.log('====================================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('💥 Verification failed:', err);
  process.exit(1);
});
