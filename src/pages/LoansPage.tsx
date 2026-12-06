import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Download, Trash2, X, Repeat } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatINR,
  formatIndianDate,
  getTodayISTString,
  LOAN_TYPE_LABELS,
} from '../utils/formatters.ts';
import { exportRowsToExcel } from '../utils/exports.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface LoanRow {
  id: number;
  loanNumber: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerUpiId: string;
  staffName: string;
  loanType: string;
  principalAmount: number;
  interestRate: string;
  interestType: string;
  tenureDays: number;
  installmentAmount: number;
  totalInterest: number;
  totalPayable: number;
  disbursedAmount: number;
  processingFee: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  remainingBalance: number;
  startDate: string;
  endDate: string;
  nextDueDate: string;
  autoDebitEnabled: boolean;
  mandateRef: string | null;
  status: string;
}

interface CustomerOption {
  id: number;
  fullName: string;
  customerCode: string;
  upiId: string | null;
}

interface StaffOption {
  id: number;
  fullName: string;
}

export function LoansPage() {
  const { appUser } = useAuth();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    customerId: '',
    staffId: '',
    loanType: 'daily_collection',
    principalAmount: '50000',
    interestRate: '15',
    interestType: 'flat',
    tenureDays: '100',
    processingFee: '500',
    startDate: getTodayISTString(),
    autoDebitEnabled: true,
    mandateRef: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setError(null);
      const [loanRows, custRows, stfRows] = await Promise.all([
        apiRequest<LoanRow[]>('/api/loans'),
        apiRequest<CustomerOption[]>('/api/customers'),
        apiRequest<StaffOption[]>('/api/staff'),
      ]);
      setLoans(loanRows);
      setCustomers(custRows);
      setStaffList(stfRows);
      if (custRows.length > 0 && !form.customerId) {
        setForm((f) => ({ ...f, customerId: String(custRows[0].id) }));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load loans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Live interest & installment calculator
  const preview = useMemo(() => {
    const principal = Math.max(0, Number(form.principalAmount) || 0);
    const rate = Math.max(0, Number(form.interestRate) || 0);
    const tenure = Math.max(1, Number(form.tenureDays) || 1);
    const fee = Math.max(0, Number(form.processingFee) || 0);

    const totalInterest =
      form.interestType === 'reducing'
        ? Math.round(principal * (rate / 100) * 0.55)
        : Math.round(principal * (rate / 100));

    const totalPayable = principal + totalInterest;
    const stepDays =
      form.loanType === 'weekly_emi'
        ? 7
        : form.loanType === 'monthly_emi'
          ? 30
          : 1;
    const installments = Math.max(1, Math.round(tenure / stepDays));
    const installmentAmount = Math.ceil(totalPayable / installments);
    const disbursedAmount = Math.max(0, principal - fee);

    return {
      totalInterest,
      totalPayable,
      installments,
      installmentAmount,
      disbursedAmount,
    };
  }, [form]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.loanNumber.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [loans, search, statusFilter]);

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await apiRequest('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          customerId: Number(form.customerId),
          staffId: form.staffId ? Number(form.staffId) : null,
          loanType: form.loanType,
          principalAmount: Number(form.principalAmount),
          interestRate: Number(form.interestRate),
          interestType: form.interestType,
          tenureDays: Number(form.tenureDays),
          processingFee: Number(form.processingFee),
          startDate: form.startDate,
          autoDebitEnabled: form.autoDebitEnabled,
          mandateRef: form.mandateRef || undefined,
          notes: form.notes || undefined,
        }),
      });
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to issue loan');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutoDebit = async (loan: LoanRow) => {
    try {
      await apiRequest(`/api/loans/${loan.id}/auto-debit`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !loan.autoDebitEnabled }),
      });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to toggle mandate');
    }
  };

  const handleDeleteLoan = async (id: number) => {
    try {
      await apiRequest(`/api/loans/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'DhanFlow_Loans.xlsx',
      'Loans',
      filtered.map((l) => ({
        Loan_Number: l.loanNumber,
        Customer: l.customerName,
        Scheme: LOAN_TYPE_LABELS[l.loanType] || l.loanType,
        Principal_INR: l.principalAmount,
        Interest_Rate_Pct: l.interestRate,
        Total_Interest_INR: l.totalInterest,
        Total_Payable_INR: l.totalPayable,
        Total_Paid_INR: l.totalPaid,
        Remaining_INR: l.remainingBalance,
        Installment_INR: l.installmentAmount,
        Start_Date: formatIndianDate(l.startDate),
        Next_Due: formatIndianDate(l.nextDueDate),
        Auto_Debit: l.autoDebitEnabled ? 'Enabled' : 'Manual',
        Status: l.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search loan # or customer..."
              className="pl-9 pr-4 py-2 rounded-lg text-sm bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] focus:outline-none focus:border-[#166534] w-64"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
            {['all', 'active', 'overdue', 'completed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#F3FAF4] text-slate-900 dark:text-[#1F2937]'
                    : 'text-slate-600 dark:text-[#64748B]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] bg-white dark:bg-[#FFFFFF] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#F3FAF4] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Issue New Loan</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-500">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
              <tr>
                <th className="text-left font-medium px-5 py-3.5">
                  Loan &amp; Borrower
                </th>
                <th className="text-left font-medium px-3 py-3.5">Scheme</th>
                <th className="text-right font-medium px-3 py-3.5">
                  Principal / Payable
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Repayment Progress
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Next Due &amp; AutoPay
                </th>
                <th className="text-right font-medium px-5 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-5 rounded bg-slate-200 dark:bg-[#DCEBDD] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="text-sm font-medium">No loans found</div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#64748B]">
                      Issue a daily, weekly, or monthly loan with automated interest calculation.
                    </p>
                    <button
                      type="button"
                      onClick={() => setModalOpen(true)}
                      className="mt-4 px-4 py-2 rounded-lg bg-[#22C55E] text-white text-xs font-semibold"
                    >
                      Issue First Loan
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((l) => {
                  const pct =
                    l.totalPayable > 0
                      ? Math.min(
                          100,
                          Math.round((l.totalPaid / l.totalPayable) * 100)
                        )
                      : 0;
                  return (
                    <tr
                      key={l.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-[#1F2937]">
                          {l.customerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono">
                          {l.loanNumber} ·{' '}
                          <span
                            className={
                              l.status === 'completed'
                                ? 'text-[#16A34A]'
                                : l.status === 'overdue'
                                  ? 'text-red-500 font-semibold'
                                  : 'text-[#166534]'
                            }
                          >
                            {l.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-xs">
                        <div className="font-medium">
                          {LOAN_TYPE_LABELS[l.loanType] || l.loanType}
                        </div>
                        <div className="text-slate-500 dark:text-[#64748B] tabular-nums">
                          {l.interestRate}% ({l.interestType}) · {l.tenureDays}d
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <div className="font-mono font-semibold tabular-nums">
                          {formatINR(l.principalAmount)}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono tabular-nums">
                          EMI {formatINR(l.installmentAmount)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 min-w-[160px]">
                        <div className="flex justify-between text-xs tabular-nums mb-1">
                          <span className="font-mono">
                            {formatINR(l.totalPaid)}
                          </span>
                          <span className="text-slate-500 dark:text-[#64748B]">
                            {pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#DCEBDD] overflow-hidden">
                          <div
                            className="h-full bg-[#22C55E]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-[#64748B] font-mono tabular-nums">
                          Bal: {formatINR(l.remainingBalance)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-xs">
                        <div className="tabular-nums font-medium">
                          {formatIndianDate(l.nextDueDate)}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleAutoDebit(l)}
                          className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${
                            l.autoDebitEnabled
                              ? 'text-[#16A34A]'
                              : 'text-slate-400 hover:text-[#166534]'
                          }`}
                        >
                          <Repeat className="w-3 h-3" />
                          <span>
                            {l.autoDebitEnabled
                              ? 'AutoPay Active'
                              : 'Enable AutoPay'}
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {(appUser?.role === 'admin' ||
                          appUser?.role === 'manager') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLoan(l.id)}
                            aria-label={`Delete ${l.loanNumber}`}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Issue New Loan Modal with Live Interest Calculator */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">
                Issue New Loan &amp; Interest Calculator
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-[#1F2937]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreateLoan}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Borrower *
                  </label>
                  <select
                    required
                    value={form.customerId}
                    onChange={(e) =>
                      setForm({ ...form, customerId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.customerCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Assigned Collector
                  </label>
                  <select
                    value={form.staffId}
                    onChange={(e) =>
                      setForm({ ...form, staffId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="">Unassigned</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Loan Scheme *
                  </label>
                  <select
                    value={form.loanType}
                    onChange={(e) =>
                      setForm({ ...form, loanType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="daily_collection">Daily Collection</option>
                    <option value="weekly_emi">Weekly EMI</option>
                    <option value="monthly_emi">Monthly EMI</option>
                    <option value="business_micro">Business Micro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Interest Method *
                  </label>
                  <select
                    value={form.interestType}
                    onChange={(e) =>
                      setForm({ ...form, interestType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="flat">Flat Interest Rate</option>
                    <option value="reducing">Reducing Balance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Principal Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1000}
                    value={form.principalAmount}
                    onChange={(e) =>
                      setForm({ ...form, principalAmount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Interest Rate (%) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.5"
                    min={0}
                    value={form.interestRate}
                    onChange={(e) =>
                      setForm({ ...form, interestRate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Tenure (Days) *
                  </label>
                  <input
                    required
                    type="number"
                    min={7}
                    value={form.tenureDays}
                    onChange={(e) =>
                      setForm({ ...form, tenureDays: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Processing Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.processingFee}
                    onChange={(e) =>
                      setForm({ ...form, processingFee: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
              </div>

              {/* Live Calculation Summary */}
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-[#64748B]">
                    Net Disbursed
                  </div>
                  <div className="mt-1 font-mono font-semibold text-sm tabular-nums">
                    {formatINR(preview.disbursedAmount)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#64748B]">
                    Total Interest
                  </div>
                  <div className="mt-1 font-mono font-semibold text-sm text-[#166534] tabular-nums">
                    {formatINR(preview.totalInterest)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#64748B]">
                    Total Payable
                  </div>
                  <div className="mt-1 font-mono font-semibold text-sm tabular-nums">
                    {formatINR(preview.totalPayable)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-[#64748B]">
                    Installment ({preview.installments}x)
                  </div>
                  <div className="mt-1 font-mono font-semibold text-sm text-[#16A34A] tabular-nums">
                    {formatINR(preview.installmentAmount)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.autoDebitEnabled}
                    onChange={(e) =>
                      setForm({ ...form, autoDebitEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-[#16A34A]"
                  />
                  <span>
                    Enable NPCI UPI AutoPay / e-Mandate for automatic recurring collection
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#DCEBDD]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold"
                >
                  {saving ? 'Issuing Loan...' : 'Confirm & Issue Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
