import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  FileText,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatINR,
  formatIndianDate,
  getTodayISTString,
  PAYMENT_METHOD_LABELS,
} from '../utils/formatters.ts';
import {
  exportRowsToExcel,
  generateCollectionReceiptPDF,
} from '../utils/exports.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface CollectionRow {
  id: number;
  receiptNumber: string;
  loanId: number;
  loanNumber: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  staffName: string;
  collectionDate: string;
  amount: number;
  principalComponent: number;
  interestComponent: number;
  penaltyAmount: number;
  paymentMethod: string;
  upiRef: string | null;
  paymentStatus: string;
  failureReason: string | null;
  isAutoDebit: boolean;
  loanRemaining: number;
}

interface ActiveLoanOption {
  id: number;
  loanNumber: string;
  customerName: string;
  installmentAmount: number;
  remainingBalance: number;
  status: string;
}

export function CollectionsPage() {
  const { appUser } = useAuth();
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [activeLoans, setActiveLoans] = useState<ActiveLoanOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    loanId: '',
    amount: '',
    penaltyAmount: '0',
    paymentMethod: 'upi',
    upiRef: '',
    collectionDate: getTodayISTString(),
    notes: '',
  });

  const loadData = async () => {
    try {
      setError(null);
      const [colRows, loanRows] = await Promise.all([
        apiRequest<CollectionRow[]>('/api/collections'),
        apiRequest<ActiveLoanOption[]>('/api/loans'),
      ]);
      setCollections(colRows);
      const active = loanRows.filter(
        (l) => l.status === 'active' || l.status === 'overdue'
      );
      setActiveLoans(active);
      if (active.length > 0 && !form.loanId) {
        setForm((f) => ({
          ...f,
          loanId: String(active[0].id),
          amount: String(active[0].installmentAmount),
        }));
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load collections'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectLoan = (loanId: string) => {
    const found = activeLoans.find((l) => String(l.id) === loanId);
    setForm({
      ...form,
      loanId,
      amount: found ? String(found.installmentAmount) : form.amount,
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collections.filter((c) => {
      if (methodFilter !== 'all' && c.paymentMethod !== methodFilter)
        return false;
      if (!q) return true;
      return (
        c.receiptNumber.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.loanNumber.toLowerCase().includes(q) ||
        (c.upiRef || '').toLowerCase().includes(q)
      );
    });
  }, [collections, search, methodFilter]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      await apiRequest('/api/collections', {
        method: 'POST',
        body: JSON.stringify({
          loanId: Number(form.loanId),
          amount: Number(form.amount),
          penaltyAmount: Number(form.penaltyAmount || 0),
          paymentMethod: form.paymentMethod,
          upiRef: form.upiRef || undefined,
          collectionDate: form.collectionDate,
          notes: form.notes || undefined,
        }),
      });
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to record collection'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/collections/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'DhanFlow_Collections.xlsx',
      'Collections',
      filtered.map((c) => ({
        Receipt: c.receiptNumber,
        Date: formatIndianDate(c.collectionDate),
        Customer: c.customerName,
        Loan: c.loanNumber,
        Amount_INR: c.amount,
        Principal_INR: c.principalComponent,
        Interest_INR: c.interestComponent,
        Mode: PAYMENT_METHOD_LABELS[c.paymentMethod] || c.paymentMethod,
        UTR_Ref: c.upiRef || '',
        Status: c.paymentStatus,
        Collected_By: c.staffName,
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
              placeholder="Search receipt, UTR, borrower..."
              className="pl-9 pr-4 py-2 rounded-lg text-sm bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] focus:outline-none focus:border-[#166534] w-64"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
            {[
              { id: 'all', label: 'All' },
              { id: 'auto_debit', label: 'AutoPay' },
              { id: 'upi', label: 'UPI' },
              { id: 'cash', label: 'Cash' },
              { id: 'bank_transfer', label: 'Bank' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethodFilter(m.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  methodFilter === m.id
                    ? 'bg-white dark:bg-[#F3FAF4] text-slate-900 dark:text-[#1F2937]'
                    : 'text-slate-600 dark:text-[#64748B]'
                }`}
              >
                {m.label}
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
            <span>Record Payment</span>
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
                  Receipt &amp; Date
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Customer &amp; Loan
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Mode &amp; UTR
                </th>
                <th className="text-right font-medium px-3 py-3.5">
                  Principal / Interest
                </th>
                <th className="text-right font-medium px-3 py-3.5">Total</th>
                <th className="text-right font-medium px-5 py-3.5">
                  Receipt PDF
                </th>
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
                    <div className="text-sm font-medium">
                      No collection records yet
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#64748B]">
                      Record cash, UPI, or bank repayments and generate printable PDF receipts.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-semibold">
                        {c.receiptNumber}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
                        {formatIndianDate(c.collectionDate)}
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-[#1F2937]">
                        {c.customerName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono">
                        {c.loanNumber} · {c.staffName}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <div>
                        {PAYMENT_METHOD_LABELS[c.paymentMethod] ||
                          c.paymentMethod}{' '}
                        ·{' '}
                        <span
                          className={
                            c.paymentStatus === 'success'
                              ? 'text-[#16A34A] font-semibold'
                              : 'text-red-500 font-semibold'
                          }
                        >
                          {c.paymentStatus}
                        </span>
                      </div>
                      <div className="font-mono text-slate-500 dark:text-[#64748B]">
                        {c.upiRef || c.failureReason || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right text-xs font-mono tabular-nums text-slate-600 dark:text-[#64748B]">
                      <div>P: {formatINR(c.principalComponent)}</div>
                      <div>I: {formatINR(c.interestComponent)}</div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono font-semibold tabular-nums">
                      {formatINR(c.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => generateCollectionReceiptPDF(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-xs font-medium text-[#166534] hover:bg-[#166534]/10 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        {(appUser?.role === 'admin' ||
                          appUser?.role === 'manager') && (
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id)}
                            aria-label={`Delete receipt ${c.receiptNumber}`}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Collection Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">
                Record Loan Collection
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecord} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">
                  Active Loan Account *
                </label>
                <select
                  required
                  value={form.loanId}
                  onChange={(e) => handleSelectLoan(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                >
                  <option value="">Select Loan</option>
                  {activeLoans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.loanNumber} — {l.customerName} (Due:{' '}
                      {formatINR(l.installmentAmount)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Amount Collected (₹) *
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
                  <label className="block text-xs font-medium mb-1">
                    Collection Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={form.collectionDate}
                    onChange={(e) =>
                      setForm({ ...form, collectionDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="upi">UPI Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank NEFT / IMPS</option>
                    <option value="razorpay_upi">Razorpay UPI</option>
                    <option value="auto_debit">UPI AutoPay</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    UTR / Transaction Reference
                  </label>
                  <input
                    value={form.upiRef}
                    onChange={(e) =>
                      setForm({ ...form, upiRef: e.target.value })
                    }
                    placeholder="Auto-generated if blank"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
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
                  {saving ? 'Recording...' : 'Save & Generate Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
