import { useEffect, useState } from 'react';
import { Play, RefreshCw, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatINR,
  formatIndianDate,
  formatIndianDateTime,
} from '../utils/formatters.ts';

interface AutoDebitLog {
  id: number;
  loanId: number;
  loanNumber: string;
  customerName: string;
  customerUpiId: string;
  scheduledDate: string;
  amount: number;
  mandateRef: string;
  gateway: string;
  status: string;
  utrNumber: string | null;
  failureReason: string | null;
  executedAt: string;
}

interface MandateLoan {
  id: number;
  loanNumber: string;
  customerName: string;
  customerPhone: string;
  customerUpiId: string;
  installmentAmount: number;
  nextDueDate: string;
  mandateRef: string | null;
  upiMandateId: string | null;
  status: string;
}

export function AutoDebitPage() {
  const [logs, setLogs] = useState<AutoDebitLog[]>([]);
  const [mandateLoans, setMandateLoans] = useState<MandateLoan[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setError(null);
      const res = await apiRequest<{
        logs: AutoDebitLog[];
        mandateLoans: MandateLoan[];
      }>('/api/auto-debit');
      setLogs(res.logs);
      setMandateLoans(res.mandateLoans);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load Auto-Debit data'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const runBatch = async (
    mode: 'due_only' | 'all_active_mandates',
    simulateFailureLoanId?: number
  ) => {
    try {
      setRunning(true);
      setBanner(null);
      setError(null);
      const res = await apiRequest<{
        processedCount: number;
        successCount: number;
        failedCount: number;
      }>('/api/auto-debit/run', {
        method: 'POST',
        body: JSON.stringify({ mode, simulateFailureLoanId }),
      });
      setBanner(
        `Batch executed: ${res.processedCount} mandates processed (${res.successCount} succeeded, ${res.failedCount} failed).`
      );
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Batch execution failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">
            NPCI UPI AutoPay &amp; e-Mandate Engine
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B] mt-1">
            {mandateLoans.length} active mandates · Automatic recurring debits settle directly into your collection ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={running}
            onClick={() => runBatch('due_only')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Running...' : 'Run Due Mandates'}</span>
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => runBatch('all_active_mandates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#F3FAF4] whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#166534]" />
            <span>Process All Active</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3.5 rounded-lg border border-[#16A34A]/40 bg-[#22C55E]/10 text-xs text-[#16A34A] font-medium">
          {banner}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-500">
          {error}
        </div>
      )}

      {/* Active Mandates */}
      <section className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD]">
          <h3 className="font-display text-sm font-semibold">
            Authorized Recurring Mandates
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
              <tr>
                <th className="text-left font-medium px-5 py-3">
                  Borrower &amp; Loan
                </th>
                <th className="text-left font-medium px-3 py-3">
                  UMRN / Mandate ID
                </th>
                <th className="text-left font-medium px-3 py-3">UPI Handle</th>
                <th className="text-left font-medium px-3 py-3">Next Debit</th>
                <th className="text-right font-medium px-3 py-3">Amount</th>
                <th className="text-right font-medium px-5 py-3">Test</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-xs text-slate-400">
                    Loading mandates...
                  </td>
                </tr>
              ) : mandateLoans.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#64748B]"
                  >
                    No active Auto-Debit mandates. Enable AutoPay on any loan in the Loans tab.
                  </td>
                </tr>
              ) : (
                mandateLoans.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium">{m.customerName}</div>
                      <div className="text-xs font-mono text-slate-500 dark:text-[#64748B]">
                        {m.loanNumber}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs font-mono text-[#166534]">
                      {m.mandateRef || 'UMRN-ACTIVE'}
                    </td>
                    <td className="px-3 py-3 text-xs font-mono">
                      {m.customerUpiId || 'Bank NACH'}
                    </td>
                    <td className="px-3 py-3 text-xs tabular-nums">
                      {formatIndianDate(m.nextDueDate)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatINR(m.installmentAmount)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={running}
                        onClick={() => runBatch('all_active_mandates', m.id)}
                        title="Simulate failed mandate debit and log retry"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-xs text-amber-500 hover:bg-amber-500/10 whitespace-nowrap"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>Test Bounce</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Execution History */}
      <section className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD]">
          <h3 className="font-display text-sm font-semibold">
            Automated Execution Log
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
              <tr>
                <th className="text-left font-medium px-5 py-3">Timestamp</th>
                <th className="text-left font-medium px-3 py-3">
                  Borrower &amp; Loan
                </th>
                <th className="text-left font-medium px-3 py-3">Gateway</th>
                <th className="text-left font-medium px-3 py-3">
                  Status &amp; UTR / Reason
                </th>
                <th className="text-right font-medium px-5 py-3">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-xs text-slate-500 dark:text-[#64748B]"
                  >
                    No automated debit attempts recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3 text-xs tabular-nums text-slate-500 dark:text-[#64748B]">
                      {formatIndianDateTime(log.executedAt)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{log.customerName}</div>
                      <div className="text-xs font-mono text-slate-500 dark:text-[#64748B]">
                        {log.loanNumber}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs">{log.gateway}</td>
                    <td className="px-3 py-3 text-xs">
                      <span
                        className={
                          log.status === 'success'
                            ? 'text-[#16A34A] font-semibold'
                            : 'text-red-500 font-semibold'
                        }
                      >
                        {log.status === 'success' ? 'Settled' : 'Failed'}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-mono text-slate-500 dark:text-[#64748B]">
                        {log.utrNumber || log.failureReason}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatINR(log.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
