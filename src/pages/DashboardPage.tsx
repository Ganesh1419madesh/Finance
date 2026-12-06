import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { RefreshCw, ArrowUpRight, Play } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatINR,
  formatINRCompact,
  formatIndianDate,
  PAYMENT_METHOD_LABELS,
} from '../utils/formatters.ts';

interface DashboardData {
  kpis: {
    totalCustomers: number;
    activeCustomers: number;
    totalLoansIssued: number;
    activeLoans: number;
    completedLoans: number;
    overdueLoans: number;
    todayCollection: number;
    monthlyCollection: number;
    totalOutstandingPrincipal: number;
    outstandingInterest: number;
    interestCollected: number;
    totalExpenses: number;
    monthlyExpenses: number;
    netIncome: number;
    todayPaymentSuccessRate: number;
    autoDebitStatus: {
      enabled: boolean;
      activeMandatesCount: number;
      runTime: string;
      lastAutoRunDate: string | null;
    };
  };
  charts: {
    dailyCollectionChart: Array<{
      date: string;
      label: string;
      cash: number;
      upi: number;
      autoDebit: number;
      total: number;
    }>;
    monthlyCollectionChart: Array<{
      month: string;
      label: string;
      collected: number;
      principal: number;
      interest: number;
      expenses: number;
    }>;
    interestIncomeChart: Array<{
      date: string;
      label: string;
      interest: number;
      cumulativeInterest: number;
    }>;
    loanDistributionChart: Array<{
      name: string;
      value: number;
      count: number;
    }>;
    paymentStatusChart: Array<{
      name: string;
      count: number;
      amount: number;
    }>;
  };
  recentCollections: Array<{
    id: number;
    receiptNumber: string;
    collectionDate: string;
    customerName: string;
    loanNumber: string;
    amount: number;
    paymentMethod: string;
    paymentStatus: string;
  }>;
  dueTodayLoans: Array<{
    id: number;
    loanNumber: string;
    customerName: string;
    customerPhone: string;
    installmentAmount: number;
    nextDueDate: string;
    autoDebitEnabled: boolean;
    status: string;
  }>;
}

const PIE_COLORS = ['#16A34A', '#166534', '#F59E0B', '#64748B'];

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningAuto, setRunningAuto] = useState(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDashboard = async () => {
    try {
      setError(null);
      const res = await apiRequest<DashboardData>('/api/dashboard');
      setData(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load dashboard metrics.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleQuickAutoDebit = async () => {
    try {
      setRunningAuto(true);
      setBatchNotice(null);
      const res = await apiRequest<{
        processedCount: number;
        successCount: number;
      }>('/api/auto-debit/run', {
        method: 'POST',
        body: JSON.stringify({ mode: 'due_only' }),
      });
      setBatchNotice(
        `Processed ${res.processedCount} due mandates (${res.successCount} succeeded).`
      );
      await loadDashboard();
    } catch (err: unknown) {
      setBatchNotice(
        err instanceof Error ? err.message : 'Auto-debit batch failed.'
      );
    } finally {
      setRunningAuto(false);
    }
  };

  const handleQuickCollect = async (loan: DashboardData['dueTodayLoans'][0]) => {
    try {
      await apiRequest('/api/collections', {
        method: 'POST',
        body: JSON.stringify({
          loanId: loan.id,
          amount: loan.installmentAmount,
          paymentMethod: 'upi',
        }),
      });
      await loadDashboard();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to collect payment.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] animate-pulse" />
          <div className="h-80 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-[#FFFFFF] border border-red-500/40 text-sm">
        <div className="font-semibold text-red-600 dark:text-red-400">
          Could not load dashboard
        </div>
        <p className="mt-1 text-slate-600 dark:text-[#64748B]">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-4 px-4 py-2 rounded-lg bg-[#22C55E] text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, charts, recentCollections, dueTodayLoans } = data;

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs text-slate-500 dark:text-[#64748B] flex flex-wrap items-center gap-2 tabular-nums">
          <span>INR Ledger</span>
          <span aria-hidden="true">·</span>
          <span>
            Auto-Debit:{' '}
            <strong
              className={
                kpis.autoDebitStatus.enabled
                  ? 'text-[#16A34A] font-semibold'
                  : 'text-amber-500 font-semibold'
              }
            >
              {kpis.autoDebitStatus.enabled ? 'Active' : 'Paused'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {kpis.autoDebitStatus.activeMandatesCount} Active Mandates (Daily{' '}
            {kpis.autoDebitStatus.runTime} IST)
          </span>
          {kpis.autoDebitStatus.lastAutoRunDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Last Batch: {formatIndianDate(kpis.autoDebitStatus.lastAutoRunDate)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {batchNotice && (
            <span className="text-xs text-[#166534] font-medium">
              {batchNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleQuickAutoDebit}
            disabled={runningAuto}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] bg-white dark:bg-[#FFFFFF] hover:bg-slate-50 dark:hover:bg-[#F3FAF4] text-xs font-semibold text-slate-800 dark:text-[#1F2937] transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 text-[#166534]" />
            <span>
              {runningAuto ? 'Running Batch...' : 'Run Due Auto-Debit'}
            </span>
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            aria-label="Refresh dashboard"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] bg-white dark:bg-[#FFFFFF] hover:bg-slate-50 dark:hover:bg-[#F3FAF4] text-slate-600 dark:text-[#64748B]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#64748B]">
            Today&apos;s Collection
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#16A34A] tabular-nums">
            {formatINR(kpis.todayCollection)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            Success rate: {kpis.todayPaymentSuccessRate}%
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#64748B]">
            Monthly Collection
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-[#1F2937] tabular-nums">
            {formatINR(kpis.monthlyCollection)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            Monthly expenses: {formatINR(kpis.monthlyExpenses)}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#64748B]">
            Outstanding Principal
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
            {formatINR(kpis.totalOutstandingPrincipal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            Outstanding interest: {formatINR(kpis.outstandingInterest)}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#64748B]">
            Net Income
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              kpis.netIncome >= 0 ? 'text-[#16A34A]' : 'text-red-500'
            }`}
          >
            {formatINR(kpis.netIncome)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            Interest {formatINR(kpis.interestCollected)} · Exp{' '}
            {formatINR(kpis.totalExpenses)}
          </div>
        </div>
      </div>

      {/* Secondary Portfolio & Operations Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Total Customers
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {kpis.totalCustomers}
          </div>
          <div className="mt-1 text-xs text-[#16A34A] tabular-nums">
            {kpis.activeCustomers} Active
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Loans Issued
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {kpis.totalLoansIssued}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            {kpis.activeLoans} Active · {kpis.completedLoans} Closed
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Interest Collected
          </div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#16A34A] tabular-nums">
            {formatINRCompact(kpis.interestCollected)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            {formatINR(kpis.interestCollected)}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Total Expenses
          </div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatINRCompact(kpis.totalExpenses)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            {formatINR(kpis.totalExpenses)}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Success Rate
          </div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#166534] tabular-nums">
            {kpis.todayPaymentSuccessRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            {kpis.overdueLoans} Overdue loans
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="text-xs text-slate-500 dark:text-[#64748B]">
            Auto-Debit Engine
          </div>
          <div className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-[#1F2937]">
            {kpis.autoDebitStatus.enabled ? 'Enabled' : 'Paused'}
          </div>
          <div className="mt-1 text-xs text-[#166534] tabular-nums">
            {kpis.autoDebitStatus.activeMandatesCount} Mandates
          </div>
        </div>
      </div>

      {/* Charts Grid: Daily & Monthly Collections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#1F2937]">
                Daily Collection Graph (14 Days)
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#64748B]">
                Breakdown by Cash, UPI Transfer, and UPI AutoPay
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailyCollectionChart}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#DCEBDD"
                  opacity={0.25}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCEBDD',
                    borderRadius: '8px',
                    color: '#1F2937',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="autoDebit"
                  name="Auto-Debit"
                  stackId="a"
                  fill="#16A34A"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="upi"
                  name="UPI / Bank"
                  stackId="a"
                  fill="#166534"
                />
                <Bar
                  dataKey="cash"
                  name="Cash"
                  stackId="a"
                  fill="#64748B"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#1F2937]">
                Monthly Collection vs Expenses (6 Months)
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#64748B]">
                Principal recovered, interest earned, and operating expenses
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyCollectionChart}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#DCEBDD"
                  opacity={0.25}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCEBDD',
                    borderRadius: '8px',
                    color: '#1F2937',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="principal"
                  name="Principal"
                  fill="#166534"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="interest"
                  name="Interest"
                  fill="#16A34A"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill="#EF4444"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Charts Row 2: Interest Income, Loan Distribution, Payment Success/Failure */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#1F2937]">
            Interest Income Graph
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B] mb-4">
            14-day cumulative interest earned
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.interestIncomeChart}>
                <defs>
                  <linearGradient id="interestGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#DCEBDD"
                  opacity={0.25}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCEBDD',
                    borderRadius: '8px',
                    color: '#1F2937',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeInterest"
                  name="Cumulative Interest"
                  stroke="#16A34A"
                  strokeWidth={2}
                  fill="url(#interestGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#1F2937]">
            Loan Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B] mb-4">
            Principal allocation across schemes
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.loanDistributionChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {charts.loanDistributionChart.map((_, index) => (
                    <Cell
                      key={index}
                      fill={PIE_COLORS[index % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCEBDD',
                    borderRadius: '8px',
                    color: '#1F2937',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#1F2937]">
            Payment Success &amp; Failure
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B] mb-4">
            Transaction settlement counts
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.paymentStatusChart} layout="vertical">
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#DCEBDD"
                  opacity={0.25}
                />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={65}
                />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'amount'
                      ? formatINR(Number(value ?? 0))
                      : `${value ?? 0} txns`
                  }
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #DCEBDD',
                    borderRadius: '8px',
                    color: '#1F2937',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Transactions" radius={[0, 4, 4, 0]}>
                  {charts.paymentStatusChart.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.name === 'Success'
                          ? '#16A34A'
                          : entry.name === 'Failed'
                            ? '#EF4444'
                            : '#F59E0B'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Tables: Due Today & Recent Collections */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold">
                Installments Due Today / Overdue
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#64748B]">
                Record instant UPI or cash settlement
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/loans')}
              className="text-xs font-medium text-[#166534] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>All Loans</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Customer</th>
                  <th className="text-left font-medium px-3 py-3">Due Date</th>
                  <th className="text-right font-medium px-3 py-3">Amount</th>
                  <th className="text-right font-medium px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
                {dueTodayLoans.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#64748B]"
                    >
                      All scheduled installments are up to date.
                    </td>
                  </tr>
                ) : (
                  dueTodayLoans.map((loan) => (
                    <tr
                      key={loan.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                    >
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#1F2937]">
                          {loan.customerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono">
                          {loan.loanNumber}
                          {loan.autoDebitEnabled ? ' · AutoPay' : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums">
                        <span
                          className={
                            loan.status === 'overdue'
                              ? 'text-red-500 font-semibold'
                              : 'text-slate-600 dark:text-[#64748B]'
                          }
                        >
                          {formatIndianDate(loan.nextDueDate)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatINR(loan.installmentAmount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleQuickCollect(loan)}
                          className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-medium whitespace-nowrap"
                        >
                          Mark Paid
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold">
                Recent Collections
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#64748B]">
                Latest receipts &amp; AutoPay credits
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="text-xs font-medium text-[#166534] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View Ledger</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
                <tr>
                  <th className="text-left font-medium px-5 py-3">Receipt</th>
                  <th className="text-left font-medium px-3 py-3">Customer</th>
                  <th className="text-left font-medium px-3 py-3">Mode</th>
                  <th className="text-right font-medium px-5 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
                {recentCollections.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#64748B]"
                    >
                      No collections recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentCollections.map((col) => (
                    <tr
                      key={col.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                    >
                      <td className="px-5 py-3">
                        <div className="font-mono text-xs font-medium text-slate-900 dark:text-[#1F2937]">
                          {col.receiptNumber}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
                          {formatIndianDate(col.collectionDate)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#1F2937] truncate max-w-[160px]">
                          {col.customerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono">
                          {col.loanNumber}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span className="text-slate-700 dark:text-[#64748B]">
                          {PAYMENT_METHOD_LABELS[col.paymentMethod] ||
                            col.paymentMethod}
                        </span>
                        <span className="mx-1 text-slate-400">·</span>
                        <span
                          className={
                            col.paymentStatus === 'success'
                              ? 'text-[#16A34A] font-medium'
                              : 'text-red-500 font-medium'
                          }
                        >
                          {col.paymentStatus === 'success'
                            ? 'Success'
                            : 'Failed'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatINR(col.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
