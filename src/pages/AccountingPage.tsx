import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatIndianDate,
} from '../utils/formatters.ts';
import { exportRowsToExcel } from '../utils/exports.ts';

interface AccountingData {
  pnl: {
    totalPrincipalDisbursed: number;
    totalPrincipalRecovered: number;
    outstandingPrincipal: number;
    totalInterestIncome: number;
    totalProcessingFees: number;
    totalPenalties: number;
    grossRevenue: number;
    totalOperatingExpenses: number;
    netProfit: number;
  };
  channelTotals: {
    cash: number;
    upi: number;
    bank_transfer: number;
    auto_debit: number;
  };
  expenseBreakdown: Array<{ category: string; amount: number }>;
  ledgerEntries: Array<{
    id: string;
    date: string;
    type: 'CREDIT' | 'DEBIT';
    account: string;
    particulars: string;
    reference: string;
    amount: number;
  }>;
}

export function AccountingPage() {
  const [data, setData] = useState<AccountingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<AccountingData>('/api/accounting')
      .then(setData)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Failed to load accounting'
        )
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="h-64 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] animate-pulse" />
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-500">
        {error || 'Unable to load accounting'}
      </div>
    );
  }

  const { pnl, channelTotals, expenseBreakdown, ledgerEntries } = data;

  const handleExportReport = () => {
    exportRowsToExcel(
      'DhanFlow_General_Ledger.xlsx',
      'General_Ledger',
      ledgerEntries.map((l) => ({
        Entry_ID: l.id,
        Date: formatIndianDate(l.date),
        Type: l.type,
        Account: l.account,
        Particulars: l.particulars,
        Reference: l.reference,
        Amount_INR: l.amount,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">
            Financial Statements &amp; General Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B]">
            Real-time Profit &amp; Loss, Capital Recovery, and Cash/UPI Settlement Breakdown
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Export Financial Ledger (Excel)</span>
        </button>
      </div>

      {/* P&L + Capital Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-3">
          <h3 className="font-display text-sm font-semibold pb-2 border-b border-slate-200 dark:border-[#DCEBDD]">
            Profit &amp; Loss Statement
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Interest Income Earned
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatINR(pnl.totalInterestIncome)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Processing Fees
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatINR(pnl.totalProcessingFees)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Late Fee Penalties
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatINR(pnl.totalPenalties)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-[#DCEBDD] font-semibold">
              <span>Gross Operating Revenue</span>
              <span className="font-mono text-[#166534] tabular-nums">
                {formatINR(pnl.grossRevenue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Less: Operating Expenses
              </span>
              <span className="font-mono text-red-500 tabular-nums">
                -{formatINR(pnl.totalOperatingExpenses)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-[#DCEBDD] text-sm font-bold">
              <span>Net Profit</span>
              <span
                className={`font-mono tabular-nums ${
                  pnl.netProfit >= 0 ? 'text-[#16A34A]' : 'text-red-500'
                }`}
              >
                {formatINR(pnl.netProfit)}
              </span>
            </div>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-3">
          <h3 className="font-display text-sm font-semibold pb-2 border-b border-slate-200 dark:border-[#DCEBDD]">
            Capital Deployment &amp; Recovery
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Total Principal Disbursed
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatINR(pnl.totalPrincipalDisbursed)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-[#64748B]">
                Principal Recovered
              </span>
              <span className="font-mono text-[#16A34A] font-medium tabular-nums">
                {formatINR(pnl.totalPrincipalRecovered)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-[#DCEBDD] font-semibold">
              <span>Outstanding Principal Book</span>
              <span className="font-mono text-[#166534] tabular-nums">
                {formatINR(pnl.outstandingPrincipal)}
              </span>
            </div>
          </div>

          <h4 className="font-display text-xs font-semibold pt-3 text-slate-500 dark:text-[#64748B]">
            Collections by Payment Rail
          </h4>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span>NPCI UPI AutoPay</span>
              <span className="font-mono tabular-nums">
                {formatINR(channelTotals.auto_debit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>UPI Direct / Razorpay</span>
              <span className="font-mono tabular-nums">
                {formatINR(channelTotals.upi)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Bank NEFT / IMPS</span>
              <span className="font-mono tabular-nums">
                {formatINR(channelTotals.bank_transfer)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Cash Drawer</span>
              <span className="font-mono tabular-nums">
                {formatINR(channelTotals.cash)}
              </span>
            </div>
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-3">
          <h3 className="font-display text-sm font-semibold pb-2 border-b border-slate-200 dark:border-[#DCEBDD]">
            Expense Breakdown
          </h3>
          {expenseBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#64748B]">
              No expenses recorded.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {expenseBreakdown.map((item) => (
                <div key={item.category} className="flex justify-between">
                  <span className="text-slate-500 dark:text-[#64748B]">
                    {EXPENSE_CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {formatINR(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* General Ledger Table */}
      <section className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD]">
          <h3 className="font-display text-sm font-semibold">
            General Ledger (Recent Credits &amp; Debits)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
              <tr>
                <th className="text-left font-medium px-5 py-3">Date</th>
                <th className="text-left font-medium px-3 py-3">Reference</th>
                <th className="text-left font-medium px-3 py-3">Account</th>
                <th className="text-left font-medium px-3 py-3">Particulars</th>
                <th className="text-left font-medium px-3 py-3">Type</th>
                <th className="text-right font-medium px-5 py-3">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {ledgerEntries.map((entry) => (
                <tr
                  key={entry.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                >
                  <td className="px-5 py-3 text-xs tabular-nums">
                    {formatIndianDate(entry.date)}
                  </td>
                  <td className="px-3 py-3 text-xs font-mono text-slate-500 dark:text-[#64748B]">
                    {entry.reference}
                  </td>
                  <td className="px-3 py-3 text-xs">{entry.account}</td>
                  <td className="px-3 py-3 text-xs font-medium">
                    {entry.particulars}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <span
                      className={
                        entry.type === 'CREDIT'
                          ? 'text-[#16A34A] font-semibold'
                          : 'text-red-500 font-semibold'
                      }
                    >
                      {entry.type}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                    {entry.type === 'CREDIT' ? '+' : '-'}
                    {formatINR(entry.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
