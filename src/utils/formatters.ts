export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? Math.round(num) : 0);
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  if (abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)} K`;
  }
  return `${sign}${formatINR(abs)}`;
}

export function formatIndianDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatIndianDateTime(ts: string | Date | null | undefined): string {
  if (!ts) return '—';
  const date = typeof ts === 'string' ? new Date(ts) : ts;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export function getTodayISTString(): string {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffsetMs).toISOString().slice(0, 10);
}

export const LOAN_TYPE_LABELS: Record<string, string> = {
  daily_collection: 'Daily Collection',
  weekly_emi: 'Weekly EMI',
  monthly_emi: 'Monthly EMI',
  business_micro: 'Business Micro',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI Transfer',
  bank_transfer: 'Bank NEFT/IMPS',
  auto_debit: 'UPI AutoPay',
  razorpay_upi: 'Razorpay UPI',
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  staff_salary: 'Staff Salary',
  office_rent: 'Office Rent',
  field_travel: 'Field Travel',
  utilities: 'Utilities',
  software_sms: 'Software & SMS/WhatsApp',
  bank_charges: 'Bank & NPCI Charges',
  other: 'Other Operating',
};
