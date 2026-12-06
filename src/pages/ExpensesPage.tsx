import React, { useEffect, useState } from 'react';
import { Plus, Download, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatIndianDate,
  getTodayISTString,
  PAYMENT_METHOD_LABELS,
} from '../utils/formatters.ts';
import { exportRowsToExcel } from '../utils/exports.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface ExpenseRow {
  id: number;
  expenseDate: string;
  category: string;
  title: string;
  amount: number;
  paymentMode: string;
  referenceNo: string | null;
  staffName: string;
  notes: string | null;
}

export function ExpensesPage() {
  const { appUser } = useAuth();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    expenseDate: getTodayISTString(),
    category: 'field_travel',
    title: '',
    amount: '',
    paymentMode: 'upi',
    referenceNo: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setError(null);
      const rows = await apiRequest<ExpenseRow[]>('/api/expenses');
      setExpenses(rows);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalAmount = expenses.reduce((s, e) => s + e.amount, 0);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
        }),
      });
      setModalOpen(false);
      setForm({
        expenseDate: getTodayISTString(),
        category: 'field_travel',
        title: '',
        amount: '',
        paymentMode: 'upi',
        referenceNo: '',
        notes: '',
      });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/expenses/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'DhanFlow_Expenses.xlsx',
      'Expenses',
      expenses.map((e) => ({
        Date: formatIndianDate(e.expenseDate),
        Category: EXPENSE_CATEGORY_LABELS[e.category] || e.category,
        Title: e.title,
        Amount_INR: e.amount,
        Payment_Mode: PAYMENT_METHOD_LABELS[e.paymentMode] || e.paymentMode,
        Reference: e.referenceNo || '',
        Notes: e.notes || '',
      }))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-500 dark:text-[#64748B]">
              Total Operating Expenses
            </div>
            <div className="font-mono text-xl font-semibold text-red-500 tabular-nums">
              {formatINR(totalAmount)}
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            {expenses.length} entries recorded
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] bg-white dark:bg-[#FFFFFF] text-xs font-medium whitespace-nowrap"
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
            <span>Log Expense</span>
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
                <th className="text-left font-medium px-5 py-3.5">Date</th>
                <th className="text-left font-medium px-3 py-3.5">
                  Particulars
                </th>
                <th className="text-left font-medium px-3 py-3.5">Category</th>
                <th className="text-left font-medium px-3 py-3.5">
                  Mode &amp; Ref
                </th>
                <th className="text-right font-medium px-3 py-3.5">Amount</th>
                <th className="text-right font-medium px-5 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-xs text-slate-400">
                    Loading expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-[#64748B]"
                  >
                    No operating expenses logged yet.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3.5 text-xs tabular-nums">
                      {formatIndianDate(exp.expenseDate)}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-medium">{exp.title}</div>
                      {exp.notes && (
                        <div className="text-xs text-slate-500 dark:text-[#64748B]">
                          {exp.notes}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-600 dark:text-[#64748B]">
                      {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <span>
                        {PAYMENT_METHOD_LABELS[exp.paymentMode] ||
                          exp.paymentMode}
                      </span>
                      {exp.referenceNo && (
                        <span className="ml-1.5 font-mono text-slate-500 dark:text-[#64748B]">
                          · {exp.referenceNo}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold text-red-500 tabular-nums">
                      {formatINR(exp.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {(appUser?.role === 'admin' ||
                        appUser?.role === 'manager') && (
                        <button
                          type="button"
                          onClick={() => handleDelete(exp.id)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">
                Log Operating Expense
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Expense Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Branch Electricity Bill"
                  className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Date *</label>
                  <input
                    required
                    type="date"
                    value={form.expenseDate}
                    onChange={(e) =>
                      setForm({ ...form, expenseDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={form.paymentMode}
                    onChange={(e) =>
                      setForm({ ...form, paymentMode: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Reference / Notes
                </label>
                <input
                  value={form.referenceNo}
                  onChange={(e) =>
                    setForm({ ...form, referenceNo: e.target.value })
                  }
                  placeholder="UTR / Voucher No."
                  className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-[#DCEBDD]">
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
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
