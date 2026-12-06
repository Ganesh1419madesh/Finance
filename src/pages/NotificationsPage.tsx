import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatIndianDateTime } from '../utils/formatters.ts';

interface NotificationRow {
  id: number;
  customerName: string;
  channel: string;
  recipientPhone: string;
  eventType: string;
  message: string;
  status: string;
  sentAt: string;
}

interface CustomerOption {
  id: number;
  fullName: string;
  phone: string;
}

export function NotificationsPage() {
  const [logs, setLogs] = useState<NotificationRow[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [message, setMessage] = useState(
    'Namaste! Friendly reminder that your loan installment is due today. Please pay via UPI or keep account funded for AutoPay.'
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [notifs, custs] = await Promise.all([
        apiRequest<NotificationRow[]>('/api/notifications'),
        apiRequest<CustomerOption[]>('/api/customers'),
      ]);
      setLogs(notifs);
      setCustomers(custs);
      if (custs.length > 0 && !customerId) {
        setCustomerId(String(custs[0].id));
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to load notifications'
      );
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSending(true);
      setError(null);
      await apiRequest('/api/notifications', {
        method: 'POST',
        body: JSON.stringify({
          customerId: Number(customerId),
          channel,
          message,
        }),
      });
      await loadData();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to send notification'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] h-fit">
        <h2 className="font-display text-base font-semibold">
          Send Payment Reminder / Alert
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#64748B] mt-1">
          Dispatch WhatsApp or DLT SMS messages to borrowers. Receipts are automatically queued on payment settlement.
        </p>

        {error && (
          <div className="mt-3 p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSend} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Recipient</label>
            <select
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.phone})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Channel</label>
            <div className="grid grid-cols-2 gap-2">
              {(['whatsapp', 'sms'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`py-2 rounded-lg border text-xs font-semibold uppercase ${
                    channel === ch
                      ? 'border-[#16A34A] bg-[#22C55E]/10 text-[#16A34A]'
                      : 'border-slate-200 dark:border-[#DCEBDD] text-slate-500'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Message</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
            />
          </div>
          <button
            type="submit"
            disabled={sending || !customerId}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Dispatching...' : 'Send Notification'}</span>
          </button>
        </form>
      </section>

      <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#DCEBDD]">
          <h3 className="font-display text-sm font-semibold">
            Notification Dispatch History
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-[#64748B]">
              No messages sent yet.
            </div>
          ) : (
            logs.map((n) => (
              <div key={n.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold">
                    {n.customerName}{' '}
                    <span className="font-mono text-slate-500 dark:text-[#64748B] font-normal">
                      · {n.recipientPhone}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-[#64748B] tabular-nums">
                    <span className="uppercase font-medium text-[#166534]">
                      {n.channel}
                    </span>{' '}
                    · {formatIndianDateTime(n.sentAt)}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#64748B] leading-relaxed">
                  {n.message}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
