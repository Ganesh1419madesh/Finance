import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatINR, formatIndianDate } from '../utils/formatters.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface StaffRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  assignedZone: string;
  monthlySalary: number;
  commissionRate: string;
  status: string;
  joinedDate: string;
  totalCollected: number;
  collectionCount: number;
  activeLoansHandled: number;
}

export function StaffPage() {
  const { appUser } = useAuth();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'collector',
    assignedZone: '',
    monthlySalary: '20000',
    commissionRate: '1.5',
  });

  const loadData = async () => {
    try {
      setError(null);
      const rows = await apiRequest<StaffRow[]>('/api/staff');
      setStaff(rows);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await apiRequest('/api/staff', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          monthlySalary: Number(form.monthlySalary),
          commissionRate: Number(form.commissionRate),
        }),
      });
      setModalOpen(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        role: 'collector',
        assignedZone: '',
        monthlySalary: '20000',
        commissionRate: '1.5',
      });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add staff');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/staff/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete staff');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">
            Field Collectors &amp; Branch Managers
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#64748B]">
            Staff added with their Google email inherit workspace access automatically on sign-in.
          </p>
        </div>
        {(appUser?.role === 'admin' || appUser?.role === 'manager') && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Staff Member</span>
          </button>
        )}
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
                  Staff Member
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Role &amp; Zone
                </th>
                <th className="text-right font-medium px-3 py-3.5">
                  Salary / Comm.
                </th>
                <th className="text-right font-medium px-3 py-3.5">
                  Total Collected
                </th>
                <th className="text-left font-medium px-3 py-3.5">Joined</th>
                <th className="text-right font-medium px-5 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#DCEBDD]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-xs text-slate-400">
                    Loading staff directory...
                  </td>
                </tr>
              ) : staff.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-[#64748B]"
                  >
                    No field staff added yet.
                  </td>
                </tr>
              ) : (
                staff.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold">{s.fullName}</div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B]">
                        {s.email} · <span className="font-mono">{s.phone}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <div className="capitalize font-medium text-[#166534]">
                        {s.role}
                      </div>
                      <div className="text-slate-500 dark:text-[#64748B]">
                        {s.assignedZone}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right text-xs font-mono tabular-nums">
                      <div>{formatINR(s.monthlySalary)}/mo</div>
                      <div className="text-slate-500 dark:text-[#64748B]">
                        {s.commissionRate}% comm.
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                      <div className="font-semibold text-[#16A34A]">
                        {formatINR(s.totalCollected)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B]">
                        {s.collectionCount} txns · {s.activeLoansHandled} loans
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs tabular-nums text-slate-500 dark:text-[#64748B]">
                      {formatIndianDate(s.joinedDate)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {appUser?.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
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
                Add Field Staff / Manager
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
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Google Sign-In Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Mobile Number *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Role *</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="collector">Field Collector</option>
                    <option value="manager">Branch Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Assigned Zone *
                  </label>
                  <input
                    required
                    value={form.assignedZone}
                    onChange={(e) =>
                      setForm({ ...form, assignedZone: e.target.value })
                    }
                    placeholder="e.g. T. Nagar"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Monthly Salary (₹)
                  </label>
                  <input
                    type="number"
                    value={form.monthlySalary}
                    onChange={(e) =>
                      setForm({ ...form, monthlySalary: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Commission (%)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    value={form.commissionRate}
                    onChange={(e) =>
                      setForm({ ...form, commissionRate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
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
                  {saving ? 'Adding...' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
