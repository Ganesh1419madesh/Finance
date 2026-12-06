import React, { useEffect, useState } from 'react';
import { CloudDownload, Save, RotateCcw, Database } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatIndianDateTime } from '../utils/formatters.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface SettingsData {
  businessName: string;
  businessUpiId: string;
  gstNumber: string;
  businessPhone: string;
  businessAddress: string;
  autoDebitEnabled: boolean;
  autoDebitRunTime: string;
  autoRetryFailed: boolean;
  smsNotificationsEnabled: boolean;
  whatsappNotificationsEnabled: boolean;
  lastBackupAt: string | null;
}

export function SettingsPage() {
  const { appUser } = useAuth();
  const [form, setForm] = useState<SettingsData | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = async () => {
    try {
      const data = await apiRequest<SettingsData>('/api/settings');
      setForm(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      setSaving(true);
      setNotice(null);
      setError(null);
      await apiRequest('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      setNotice('Settings saved to PostgreSQL.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setNotice(null);
      const snapshot = await apiRequest<Record<string, unknown>>(
        '/api/backup/export'
      );
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DhanFlow_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Cloud backup JSON snapshot downloaded.');
      await loadSettings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Backup export failed');
    }
  };

  const handleResetWorkspace = async () => {
    try {
      setNotice(null);
      await apiRequest('/api/workspace/reset', { method: 'POST' });
      setNotice('All workspace portfolio records cleared.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  const handleSeedSample = async () => {
    try {
      setNotice(null);
      const res = await apiRequest<{ seeded: boolean }>(
        '/api/workspace/seed',
        { method: 'POST' }
      );
      setNotice(
        res.seeded
          ? 'Sample Indian microfinance portfolio loaded.'
          : 'Workspace already contains active records.'
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Seed failed');
    }
  };

  if (!form) {
    return (
      <div className="h-64 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] animate-pulse" />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {notice && (
        <div className="p-3.5 rounded-lg border border-[#16A34A]/40 bg-[#22C55E]/10 text-xs text-[#16A34A] font-medium">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-500">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="p-6 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-5"
      >
        <h2 className="font-display text-base font-semibold">
          Business Profile &amp; UPI Gateway Configuration
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">
              Business / NBFC Name
            </label>
            <input
              value={form.businessName}
              onChange={(e) =>
                setForm({ ...form, businessName: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Collection UPI VPA
            </label>
            <input
              value={form.businessUpiId}
              onChange={(e) =>
                setForm({ ...form, businessUpiId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">GSTIN</label>
            <input
              value={form.gstNumber || ''}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Support Phone
            </label>
            <input
              value={form.businessPhone || ''}
              onChange={(e) =>
                setForm({ ...form, businessPhone: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">
              Registered Office Address
            </label>
            <input
              value={form.businessAddress || ''}
              onChange={(e) =>
                setForm({ ...form, businessAddress: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-[#DCEBDD] space-y-3">
          <h3 className="font-display text-sm font-semibold">
            Automated Scheduler &amp; Notification Channels
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoDebitEnabled}
                onChange={(e) =>
                  setForm({ ...form, autoDebitEnabled: e.target.checked })
                }
              />
              <span>Enable Daily Auto-Debit Mandate Scheduler</span>
            </label>
            <div>
              <label className="block text-xs font-medium mb-1">
                Scheduled Execution Time (IST)
              </label>
              <input
                type="time"
                value={form.autoDebitRunTime}
                onChange={(e) =>
                  setForm({ ...form, autoDebitRunTime: e.target.value })
                }
                className="px-3 py-1.5 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
              />
            </div>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.whatsappNotificationsEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    whatsappNotificationsEnabled: e.target.checked,
                  })
                }
              />
              <span>Auto-Send WhatsApp Payment Receipts</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.smsNotificationsEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    smsNotificationsEnabled: e.target.checked,
                  })
                }
              />
              <span>Auto-Send DLT SMS Alerts &amp; Failure Notices</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Cloud Backup & Android APK / Data Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="p-6 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-3">
          <h3 className="font-display text-sm font-semibold">
            Cloud Backup &amp; Export Snapshot
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#64748B]">
            Export all customers, loans, collections, expenses, and staff tables into a portable JSON archive.
          </p>
          <div className="text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
            Last backup: {formatIndianDateTime(form.lastBackupAt)}
          </div>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] hover:bg-slate-50 dark:hover:bg-[#F3FAF4] text-xs font-semibold"
          >
            <CloudDownload className="w-4 h-4 text-[#166534]" />
            <span>Download Full Backup (.json)</span>
          </button>
        </section>

        {appUser?.role === 'admin' && (
          <section className="p-6 rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] space-y-3">
            <h3 className="font-display text-sm font-semibold">
              Workspace Portfolio Data
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#64748B]">
              Clear all portfolio rows to start fresh, or reload the Indian microfinance sample dataset when empty.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSeedSample}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-xs font-medium hover:bg-slate-50 dark:hover:bg-[#F3FAF4]"
              >
                <Database className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Load Sample Data</span>
              </button>
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-500/40 text-red-500 text-xs font-medium hover:bg-red-500/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear All Records</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
