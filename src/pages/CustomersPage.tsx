import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Download, Trash2, Edit2, X } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatINR } from '../utils/formatters.ts';
import { exportRowsToExcel } from '../utils/exports.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface CustomerRow {
  id: number;
  customerCode: string;
  fullName: string;
  phone: string;
  altPhone: string | null;
  email: string | null;
  address: string;
  city: string;
  aadhaarLast4: string | null;
  panNumber: string | null;
  upiId: string | null;
  bankAccount: string | null;
  ifscCode: string | null;
  assignedStaffId: number | null;
  assignedStaffName: string;
  kycVerified: boolean;
  status: string;
  activeLoanCount: number;
  totalOutstanding: number;
}

interface StaffOption {
  id: number;
  fullName: string;
  assignedZone: string;
}

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  altPhone: '',
  email: '',
  address: '',
  city: 'Chennai',
  aadhaarLast4: '',
  panNumber: '',
  upiId: '',
  bankAccount: '',
  ifscCode: '',
  assignedStaffId: '',
};

export function CustomersPage() {
  const { appUser } = useAuth();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [staffList, setStaffList] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setError(null);
      const [custs, stf] = await Promise.all([
        apiRequest<CustomerRow[]>('/api/customers'),
        apiRequest<StaffOption[]>('/api/staff'),
      ]);
      setCustomers(custs);
      setStaffList(stf);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.customerCode.toLowerCase().includes(q) ||
        (c.upiId || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const openNewModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (c: CustomerRow) => {
    setEditingId(c.id);
    setForm({
      fullName: c.fullName,
      phone: c.phone,
      altPhone: c.altPhone || '',
      email: c.email || '',
      address: c.address,
      city: c.city,
      aadhaarLast4: c.aadhaarLast4 || '',
      panNumber: c.panNumber || '',
      upiId: c.upiId || '',
      bankAccount: c.bankAccount || '',
      ifscCode: c.ifscCode || '',
      assignedStaffId: c.assignedStaffId ? String(c.assignedStaffId) : '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError(null);
      const payload = {
        ...form,
        assignedStaffId: form.assignedStaffId
          ? Number(form.assignedStaffId)
          : null,
      };
      if (editingId) {
        await apiRequest(`/api/customers/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/customers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/customers/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'DhanFlow_Customers.xlsx',
      'Customers',
      filtered.map((c) => ({
        Code: c.customerCode,
        Name: c.fullName,
        Phone: c.phone,
        Email: c.email || '',
        Address: c.address,
        City: c.city,
        UPI_ID: c.upiId || '',
        Bank_Account: c.bankAccount || '',
        IFSC: c.ifscCode || '',
        Assigned_Staff: c.assignedStaffName,
        Active_Loans: c.activeLoanCount,
        Outstanding_INR: c.totalOutstanding,
        Status: c.status,
      }))
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, UPI ID..."
              className="pl-9 pr-4 py-2 rounded-lg text-sm bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] focus:outline-none focus:border-[#166534] w-64"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]">
            {['all', 'active', 'defaulted', 'inactive'].map((st) => (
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
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-500">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-[#64748B] border-b border-slate-200 dark:border-[#DCEBDD]">
              <tr>
                <th className="text-left font-medium px-5 py-3.5">
                  Borrower / Code
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Contact &amp; Location
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  UPI / Bank KYC
                </th>
                <th className="text-left font-medium px-3 py-3.5">
                  Field Officer
                </th>
                <th className="text-right font-medium px-3 py-3.5">
                  Outstanding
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
                    <div className="text-sm font-medium text-slate-900 dark:text-[#1F2937]">
                      No customers found
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#64748B]">
                      Add a borrower profile with UPI and KYC details to start issuing loans.
                    </p>
                    <button
                      type="button"
                      onClick={openNewModal}
                      className="mt-4 px-4 py-2 rounded-lg bg-[#22C55E] text-white text-xs font-semibold"
                    >
                      Add First Customer
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#F3FAF4]/60"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-[#1F2937]">
                        {c.fullName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B] font-mono">
                        {c.customerCode} ·{' '}
                        <span
                          className={
                            c.status === 'active'
                              ? 'text-[#16A34A]'
                              : c.status === 'defaulted'
                                ? 'text-red-500'
                                : 'text-slate-400'
                          }
                        >
                          {c.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <div className="font-mono text-slate-900 dark:text-[#1F2937]">
                        {c.phone}
                      </div>
                      <div className="text-slate-500 dark:text-[#64748B] truncate max-w-[200px]">
                        {c.address}, {c.city}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs">
                      <div className="font-mono text-[#166534]">
                        {c.upiId || 'No UPI linked'}
                      </div>
                      <div className="text-slate-500 dark:text-[#64748B] font-mono">
                        {c.aadhaarLast4 ? `Aadhaar ****${c.aadhaarLast4}` : 'KYC Pending'}
                        {c.panNumber ? ` · ${c.panNumber}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-700 dark:text-[#64748B]">
                      {c.assignedStaffName}
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <div className="font-mono font-semibold tabular-nums">
                        {formatINR(c.totalOutstanding)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#64748B] tabular-nums">
                        {c.activeLoanCount} active loans
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          aria-label={`Edit ${c.fullName}`}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#DCEBDD] text-slate-600 dark:text-[#64748B] hover:text-slate-900 dark:hover:text-[#1F2937]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {(appUser?.role === 'admin' ||
                          appUser?.role === 'manager') && (
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id)}
                            aria-label={`Delete ${c.fullName}`}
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

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-[#DCEBDD] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">
                {editingId ? 'Edit Customer Profile' : 'New Customer & KYC'}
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
              onSubmit={handleSubmit}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Full Name / Business Name *
                  </label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
                    placeholder="e.g. Murugan Stores"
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
                    placeholder="+91 98401 00000"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="customer@gmail.com"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Assigned Field Staff
                  </label>
                  <select
                    value={form.assignedStaffId}
                    onChange={(e) =>
                      setForm({ ...form, assignedStaffId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  >
                    <option value="">Unassigned</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.assignedZone})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Shop / Residential Address *
                  </label>
                  <input
                    required
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    placeholder="Street, Market Area"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">City</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    UPI ID (for AutoPay &amp; Collect)
                  </label>
                  <input
                    value={form.upiId}
                    onChange={(e) =>
                      setForm({ ...form, upiId: e.target.value })
                    }
                    placeholder="name@okicici"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Aadhaar Last 4 Digits
                  </label>
                  <input
                    maxLength={4}
                    value={form.aadhaarLast4}
                    onChange={(e) =>
                      setForm({ ...form, aadhaarLast4: e.target.value })
                    }
                    placeholder="4821"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    PAN Number
                  </label>
                  <input
                    maxLength={10}
                    value={form.panNumber}
                    onChange={(e) =>
                      setForm({ ...form, panNumber: e.target.value })
                    }
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Bank Account Number
                  </label>
                  <input
                    value={form.bankAccount}
                    onChange={(e) =>
                      setForm({ ...form, bankAccount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    IFSC Code
                  </label>
                  <input
                    value={form.ifscCode}
                    onChange={(e) =>
                      setForm({ ...form, ifscCode: e.target.value })
                    }
                    placeholder="ICIC0000018"
                    className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#FFFFFF] border border-slate-200 dark:border-[#DCEBDD] font-mono uppercase"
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
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
