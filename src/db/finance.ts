import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  autoDebitLogs,
  collections,
  customers,
  expenses,
  loans,
  notifications,
  staff,
  systemSettings,
} from './schema.ts';
import { seedWorkspaceIfEmpty } from './seed.ts';

export function getTodayIST(): string {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffsetMs).toISOString().slice(0, 10);
}

export function getCurrentHourIST(): number {
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffsetMs).getUTCHours();
}

export function addDays(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getInstallmentStepDays(loanType: string): number {
  if (loanType === 'weekly_emi') return 7;
  if (loanType === 'monthly_emi') return 30;
  return 1;
}

function formatShortDate(dateStr: string): string {
  const [, month, day] = dateStr.split('-');
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${day} ${months[Math.max(0, Number(month) - 1)] || month}`;
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${months[Math.max(0, Number(month) - 1)] || month} ${year.slice(2)}`;
}

export async function maybeRunScheduledAutoDebit(ownerUid: string) {
  try {
    const today = getTodayIST();
    const [settings] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.ownerUid, ownerUid))
      .limit(1);

    if (!settings || !settings.autoDebitEnabled) return;
    if (settings.lastAutoRunDate === today) return;

    const scheduledHour = Number(
      (settings.autoDebitRunTime || '09:00').split(':')[0] || 9
    );
    if (getCurrentHourIST() < scheduledHour) return;

    await runAutoDebitBatch(ownerUid, { mode: 'due_only' });
  } catch (err) {
    console.error('Lazy scheduled auto-debit check skipped:', err);
  }
}

export async function getDashboardOverview(ownerUid: string) {
  try {
    const today = getTodayIST();
    const monthPrefix = today.slice(0, 7);

    const [
      allCustomers,
      allLoans,
      allCollections,
      allExpenses,
      allAutoLogs,
      settingsRows,
      allStaff,
    ] = await Promise.all([
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
      db
        .select()
        .from(collections)
        .where(eq(collections.ownerUid, ownerUid))
        .orderBy(desc(collections.collectionDate), desc(collections.id)),
      db
        .select()
        .from(expenses)
        .where(eq(expenses.ownerUid, ownerUid))
        .orderBy(desc(expenses.expenseDate)),
      db
        .select()
        .from(autoDebitLogs)
        .where(eq(autoDebitLogs.ownerUid, ownerUid))
        .orderBy(desc(autoDebitLogs.executedAt))
        .limit(20),
      db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.ownerUid, ownerUid))
        .limit(1),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
    ]);

    const customerMap = new Map(allCustomers.map((c) => [c.id, c]));
    const loanMap = new Map(allLoans.map((l) => [l.id, l]));
    const staffMap = new Map(allStaff.map((s) => [s.id, s]));

    const totalCustomers = allCustomers.length;
    const activeCustomers = allCustomers.filter(
      (c) => c.status === 'active'
    ).length;

    const totalLoansIssued = allLoans.length;
    const activeLoans = allLoans.filter(
      (l) => l.status === 'active' || l.status === 'overdue'
    ).length;
    const completedLoans = allLoans.filter(
      (l) => l.status === 'completed' || l.status === 'closed'
    ).length;
    const overdueLoans = allLoans.filter(
      (l) => l.status === 'overdue' || (l.status === 'active' && l.nextDueDate < today)
    ).length;

    const successfulCollections = allCollections.filter(
      (c) => c.paymentStatus === 'success'
    );

    const todayCollection = successfulCollections
      .filter((c) => c.collectionDate === today)
      .reduce((sum, c) => sum + c.amount, 0);

    const monthlyCollection = successfulCollections
      .filter((c) => c.collectionDate.startsWith(monthPrefix))
      .reduce((sum, c) => sum + c.amount, 0);

    const totalOutstandingPrincipal = allLoans
      .filter((l) => l.status === 'active' || l.status === 'overdue')
      .reduce(
        (sum, l) => sum + Math.max(0, l.principalAmount - l.principalPaid),
        0
      );

    const outstandingInterest = allLoans
      .filter((l) => l.status === 'active' || l.status === 'overdue')
      .reduce(
        (sum, l) => sum + Math.max(0, l.totalInterest - l.interestPaid),
        0
      );

    const interestCollected = allLoans.reduce(
      (sum, l) => sum + l.interestPaid,
      0
    );
    const processingFees = allLoans.reduce(
      (sum, l) => sum + l.processingFee,
      0
    );
    const totalExpenses = allExpenses.reduce((sum, e) => sum + e.amount, 0);
    const monthlyExpenses = allExpenses
      .filter((e) => e.expenseDate.startsWith(monthPrefix))
      .reduce((sum, e) => sum + e.amount, 0);

    const netIncome = interestCollected + processingFees - totalExpenses;

    const todayAttempts = allCollections.filter(
      (c) => c.collectionDate === today
    );
    const todaySuccessCount = todayAttempts.filter(
      (c) => c.paymentStatus === 'success'
    ).length;
    const todayPaymentSuccessRate =
      todayAttempts.length > 0
        ? Math.round((todaySuccessCount / todayAttempts.length) * 100)
        : allCollections.length > 0
          ? Math.round(
              (successfulCollections.length / allCollections.length) * 100
            )
          : 100;

    const activeMandatesCount = allLoans.filter(
      (l) =>
        (l.status === 'active' || l.status === 'overdue') && l.autoDebitEnabled
    ).length;

    const settings = settingsRows[0] || {
      autoDebitEnabled: true,
      autoDebitRunTime: '09:00',
      lastAutoRunDate: null,
      businessName: 'DhanFlow Finance Pvt. Ltd.',
      businessUpiId: 'dhanflow.collections@icici',
    };

    // Chart 1: Daily Collection Graph (Last 14 days)
    const dailyMap = new Map<
      string,
      {
        date: string;
        label: string;
        cash: number;
        upi: number;
        autoDebit: number;
        total: number;
        interest: number;
      }
    >();
    for (let i = -13; i <= 0; i++) {
      const d = addDays(today, i);
      dailyMap.set(d, {
        date: d,
        label: formatShortDate(d),
        cash: 0,
        upi: 0,
        autoDebit: 0,
        total: 0,
        interest: 0,
      });
    }
    for (const c of successfulCollections) {
      const entry = dailyMap.get(c.collectionDate);
      if (!entry) continue;
      if (c.paymentMethod === 'auto_debit' || c.isAutoDebit) {
        entry.autoDebit += c.amount;
      } else if (
        c.paymentMethod === 'upi' ||
        c.paymentMethod === 'razorpay_upi' ||
        c.paymentMethod === 'bank_transfer'
      ) {
        entry.upi += c.amount;
      } else {
        entry.cash += c.amount;
      }
      entry.total += c.amount;
      entry.interest += c.interestComponent;
    }
    const dailyCollectionChart = Array.from(dailyMap.values());

    // Chart 2: Interest Income Graph (Cumulative + Daily over 14 days)
    let runningInterest = 0;
    const interestIncomeChart = dailyCollectionChart.map((d) => {
      runningInterest += d.interest;
      return {
        date: d.date,
        label: d.label,
        interest: d.interest,
        cumulativeInterest: runningInterest,
      };
    });

    // Chart 3: Monthly Collection Graph (Last 6 months)
    const monthBuckets = new Map<
      string,
      {
        month: string;
        label: string;
        collected: number;
        principal: number;
        interest: number;
        expenses: number;
      }
    >();
    const todayDate = new Date(`${today}T00:00:00Z`);
    for (let m = 5; m >= 0; m--) {
      const d = new Date(
        Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth() - m, 1)
      );
      const ym = d.toISOString().slice(0, 7);
      monthBuckets.set(ym, {
        month: ym,
        label: formatMonthLabel(ym),
        collected: 0,
        principal: 0,
        interest: 0,
        expenses: 0,
      });
    }
    for (const c of successfulCollections) {
      const ym = c.collectionDate.slice(0, 7);
      const bucket = monthBuckets.get(ym);
      if (bucket) {
        bucket.collected += c.amount;
        bucket.principal += c.principalComponent;
        bucket.interest += c.interestComponent;
      }
    }
    for (const e of allExpenses) {
      const ym = e.expenseDate.slice(0, 7);
      const bucket = monthBuckets.get(ym);
      if (bucket) {
        bucket.expenses += e.amount;
      }
    }
    const monthlyCollectionChart = Array.from(monthBuckets.values());

    // Chart 4: Loan Distribution
    const loanTypeLabels: Record<string, string> = {
      daily_collection: 'Daily Collection',
      weekly_emi: 'Weekly EMI',
      monthly_emi: 'Monthly EMI',
      business_micro: 'Business Micro',
    };
    const distMap = new Map<
      string,
      { name: string; value: number; count: number }
    >();
    for (const l of allLoans) {
      const name = loanTypeLabels[l.loanType] || l.loanType;
      const prev = distMap.get(name) || { name, value: 0, count: 0 };
      prev.value += l.principalAmount;
      prev.count += 1;
      distMap.set(name, prev);
    }
    const loanDistributionChart = Array.from(distMap.values());

    // Chart 5: Payment Success / Failure Chart
    const statusStats = {
      success: { name: 'Success', count: 0, amount: 0 },
      failed: { name: 'Failed', count: 0, amount: 0 },
      pending: { name: 'Pending', count: 0, amount: 0 },
    };
    for (const c of allCollections) {
      if (c.paymentStatus === 'failed') {
        statusStats.failed.count += 1;
        statusStats.failed.amount += c.amount;
      } else if (c.paymentStatus === 'pending') {
        statusStats.pending.count += 1;
        statusStats.pending.amount += c.amount;
      } else {
        statusStats.success.count += 1;
        statusStats.success.amount += c.amount;
      }
    }
    const paymentStatusChart = Object.values(statusStats);

    const recentCollections = allCollections.slice(0, 8).map((c) => ({
      ...c,
      customerName: customerMap.get(c.customerId)?.fullName || 'Customer',
      loanNumber: loanMap.get(c.loanId)?.loanNumber || 'Loan',
      staffName: c.staffId
        ? staffMap.get(c.staffId)?.fullName || 'Auto System'
        : 'Auto System',
    }));

    const dueTodayLoans = allLoans
      .filter(
        (l) =>
          (l.status === 'active' || l.status === 'overdue') &&
          l.nextDueDate <= today
      )
      .slice(0, 8)
      .map((l) => ({
        ...l,
        customerName: customerMap.get(l.customerId)?.fullName || 'Customer',
        customerPhone: customerMap.get(l.customerId)?.phone || '',
      }));

    const recentAutoDebits = allAutoLogs.slice(0, 6).map((log) => ({
      ...log,
      customerName: customerMap.get(log.customerId)?.fullName || 'Customer',
      loanNumber: loanMap.get(log.loanId)?.loanNumber || 'Loan',
    }));

    return {
      kpis: {
        totalCustomers,
        activeCustomers,
        totalLoansIssued,
        activeLoans,
        completedLoans,
        overdueLoans,
        todayCollection,
        monthlyCollection,
        totalOutstandingPrincipal,
        outstandingInterest,
        interestCollected,
        totalExpenses,
        monthlyExpenses,
        netIncome,
        todayPaymentSuccessRate,
        autoDebitStatus: {
          enabled: settings.autoDebitEnabled,
          activeMandatesCount,
          runTime: settings.autoDebitRunTime,
          lastAutoRunDate: settings.lastAutoRunDate,
        },
      },
      charts: {
        dailyCollectionChart,
        monthlyCollectionChart,
        interestIncomeChart,
        loanDistributionChart,
        paymentStatusChart,
      },
      recentCollections,
      dueTodayLoans,
      recentAutoDebits,
      businessInfo: {
        businessName: settings.businessName,
        businessUpiId: settings.businessUpiId,
      },
    };
  } catch (error) {
    console.error('Failed to load dashboard overview:', error);
    throw new Error('Failed to load dashboard summary.', { cause: error });
  }
}

export async function listCustomers(ownerUid: string) {
  try {
    const [rows, staffRows, loanRows] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(eq(customers.ownerUid, ownerUid))
        .orderBy(desc(customers.id)),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
    ]);

    const staffMap = new Map(staffRows.map((s) => [s.id, s]));
    return rows.map((c) => {
      const custLoans = loanRows.filter((l) => l.customerId === c.id);
      const activeLoanCount = custLoans.filter(
        (l) => l.status === 'active' || l.status === 'overdue'
      ).length;
      const totalOutstanding = custLoans
        .filter((l) => l.status === 'active' || l.status === 'overdue')
        .reduce((s, l) => s + Math.max(0, l.totalPayable - l.totalPaid), 0);

      return {
        ...c,
        assignedStaffName: c.assignedStaffId
          ? staffMap.get(c.assignedStaffId)?.fullName || 'Unassigned'
          : 'Unassigned',
        activeLoanCount,
        totalOutstanding,
      };
    });
  } catch (error) {
    console.error('Failed to list customers:', error);
    throw new Error('Failed to retrieve customers.', { cause: error });
  }
}

export async function createCustomer(
  ownerUid: string,
  payload: {
    fullName: string;
    phone: string;
    altPhone?: string;
    email?: string;
    address: string;
    city?: string;
    aadhaarLast4?: string;
    panNumber?: string;
    upiId?: string;
    bankAccount?: string;
    ifscCode?: string;
    assignedStaffId?: number | null;
    kycVerified?: boolean;
  }
) {
  try {
    const existing = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.ownerUid, ownerUid));

    const code = `CUST-${1001 + existing.length + Math.floor(Math.random() * 50)}`;

    const [created] = await db
      .insert(customers)
      .values({
        ownerUid,
        customerCode: code,
        fullName: payload.fullName.trim(),
        phone: payload.phone.trim(),
        altPhone: payload.altPhone?.trim() || null,
        email: payload.email?.trim() || null,
        address: payload.address.trim(),
        city: payload.city?.trim() || 'Chennai',
        aadhaarLast4: payload.aadhaarLast4?.trim() || null,
        panNumber: payload.panNumber?.trim().toUpperCase() || null,
        upiId: payload.upiId?.trim() || null,
        bankAccount: payload.bankAccount?.trim() || null,
        ifscCode: payload.ifscCode?.trim().toUpperCase() || null,
        assignedStaffId: payload.assignedStaffId || null,
        kycVerified: payload.kycVerified ?? true,
        status: 'active',
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Failed to create customer:', error);
    throw new Error('Failed to create customer.', { cause: error });
  }
}

export async function updateCustomer(
  ownerUid: string,
  customerId: number,
  payload: Partial<{
    fullName: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    upiId: string;
    bankAccount: string;
    ifscCode: string;
    assignedStaffId: number | null;
    status: string;
    kycVerified: boolean;
  }>
) {
  try {
    const [updated] = await db
      .update(customers)
      .set(payload)
      .where(
        and(eq(customers.id, customerId), eq(customers.ownerUid, ownerUid))
      )
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update customer:', error);
    throw new Error('Failed to update customer.', { cause: error });
  }
}

export async function deleteCustomer(ownerUid: string, customerId: number) {
  try {
    await db
      .delete(customers)
      .where(
        and(eq(customers.id, customerId), eq(customers.ownerUid, ownerUid))
      );
    return { deleted: true };
  } catch (error) {
    console.error('Failed to delete customer:', error);
    throw new Error('Failed to delete customer.', { cause: error });
  }
}

export async function listLoans(ownerUid: string) {
  try {
    const [loanRows, customerRows, staffRows] = await Promise.all([
      db
        .select()
        .from(loans)
        .where(eq(loans.ownerUid, ownerUid))
        .orderBy(desc(loans.id)),
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
    ]);

    const customerMap = new Map(customerRows.map((c) => [c.id, c]));
    const staffMap = new Map(staffRows.map((s) => [s.id, s]));

    return loanRows.map((l) => {
      const cust = customerMap.get(l.customerId);
      const stf = l.staffId ? staffMap.get(l.staffId) : null;
      return {
        ...l,
        customerName: cust?.fullName || 'Unknown Customer',
        customerPhone: cust?.phone || '',
        customerCode: cust?.customerCode || '',
        customerUpiId: cust?.upiId || '',
        staffName: stf?.fullName || 'Unassigned',
        remainingBalance: Math.max(0, l.totalPayable - l.totalPaid),
        remainingPrincipal: Math.max(0, l.principalAmount - l.principalPaid),
        remainingInterest: Math.max(0, l.totalInterest - l.interestPaid),
      };
    });
  } catch (error) {
    console.error('Failed to list loans:', error);
    throw new Error('Failed to retrieve loans.', { cause: error });
  }
}

export async function createLoan(
  ownerUid: string,
  payload: {
    customerId: number;
    staffId?: number | null;
    loanType: string;
    principalAmount: number;
    interestRate: number;
    interestType?: string;
    tenureDays: number;
    processingFee?: number;
    startDate?: string;
    autoDebitEnabled?: boolean;
    mandateRef?: string;
    upiMandateId?: string;
    notes?: string;
  }
) {
  try {
    const principal = Math.round(Number(payload.principalAmount));
    const rate = Number(payload.interestRate);
    const tenureDays = Math.max(1, Math.round(Number(payload.tenureDays)));
    const fee = Math.max(0, Math.round(Number(payload.processingFee || 0)));
    const interestType = payload.interestType || 'flat';

    // Flat vs Reducing interest calculation
    const totalInterest =
      interestType === 'reducing'
        ? Math.round((principal * (rate / 100) * 0.55))
        : Math.round(principal * (rate / 100));

    const totalPayable = principal + totalInterest;
    const stepDays = getInstallmentStepDays(payload.loanType);
    const numInstallments = Math.max(1, Math.round(tenureDays / stepDays));
    const installmentAmount = Math.ceil(totalPayable / numInstallments);

    const startDate = payload.startDate || getTodayIST();
    const endDate = addDays(startDate, tenureDays);
    const nextDueDate = addDays(startDate, stepDays);

    const existingCount = await db
      .select({ id: loans.id })
      .from(loans)
      .where(eq(loans.ownerUid, ownerUid));

    const loanNumber = `LN-${new Date().getFullYear()}-${101 + existingCount.length}`;

    const [created] = await db
      .insert(loans)
      .values({
        ownerUid,
        loanNumber,
        customerId: payload.customerId,
        staffId: payload.staffId || null,
        loanType: payload.loanType,
        principalAmount: principal,
        interestRate: rate.toFixed(2),
        interestType,
        tenureDays,
        installmentAmount,
        totalInterest,
        totalPayable,
        disbursedAmount: Math.max(0, principal - fee),
        processingFee: fee,
        principalPaid: 0,
        interestPaid: 0,
        totalPaid: 0,
        startDate,
        endDate,
        nextDueDate,
        autoDebitEnabled: Boolean(payload.autoDebitEnabled),
        mandateRef: payload.autoDebitEnabled
          ? payload.mandateRef || `UMRN-UPI-${Date.now().toString().slice(-6)}`
          : null,
        upiMandateId: payload.autoDebitEnabled
          ? payload.upiMandateId || `UPI-AUTO-${Date.now().toString().slice(-5)}`
          : null,
        status: 'active',
        notes: payload.notes || null,
      })
      .returning();

    // Fetch customer for notification log
    const [cust] = await db
      .select()
      .from(customers)
      .where(
        and(eq(customers.id, payload.customerId), eq(customers.ownerUid, ownerUid))
      )
      .limit(1);

    if (cust) {
      await db.insert(notifications).values({
        ownerUid,
        customerId: cust.id,
        channel: 'whatsapp',
        recipientPhone: cust.phone,
        eventType: 'loan_disbursed',
        message: `Namaste ${cust.fullName}! Your loan ${loanNumber} for Rs.${principal.toLocaleString('en-IN')} has been disbursed. Installment: Rs.${installmentAmount.toLocaleString('en-IN')}.`,
        status: 'delivered',
      });
    }

    return created;
  } catch (error) {
    console.error('Failed to create loan:', error);
    throw new Error('Failed to issue new loan.', { cause: error });
  }
}

export async function toggleLoanAutoDebit(
  ownerUid: string,
  loanId: number,
  enabled: boolean,
  mandateRef?: string
) {
  try {
    const [updated] = await db
      .update(loans)
      .set({
        autoDebitEnabled: enabled,
        mandateRef: enabled
          ? mandateRef || `UMRN-NPCI-${Date.now().toString().slice(-6)}`
          : null,
        upiMandateId: enabled
          ? `UPI-AUTO-${Date.now().toString().slice(-5)}`
          : null,
      })
      .where(and(eq(loans.id, loanId), eq(loans.ownerUid, ownerUid)))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to toggle auto debit:', error);
    throw new Error('Failed to update Auto-Debit mandate.', { cause: error });
  }
}

export async function updateLoanStatus(
  ownerUid: string,
  loanId: number,
  status: string
) {
  try {
    const [updated] = await db
      .update(loans)
      .set({ status })
      .where(and(eq(loans.id, loanId), eq(loans.ownerUid, ownerUid)))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update loan status:', error);
    throw new Error('Failed to update loan status.', { cause: error });
  }
}

export async function deleteLoan(ownerUid: string, loanId: number) {
  try {
    await db
      .delete(loans)
      .where(and(eq(loans.id, loanId), eq(loans.ownerUid, ownerUid)));
    return { deleted: true };
  } catch (error) {
    console.error('Failed to delete loan:', error);
    throw new Error('Failed to delete loan.', { cause: error });
  }
}

export async function listCollections(ownerUid: string) {
  try {
    const [rows, customerRows, loanRows, staffRows] = await Promise.all([
      db
        .select()
        .from(collections)
        .where(eq(collections.ownerUid, ownerUid))
        .orderBy(desc(collections.collectionDate), desc(collections.id)),
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
    ]);

    const customerMap = new Map(customerRows.map((c) => [c.id, c]));
    const loanMap = new Map(loanRows.map((l) => [l.id, l]));
    const staffMap = new Map(staffRows.map((s) => [s.id, s]));

    return rows.map((c) => {
      const cust = customerMap.get(c.customerId);
      const loan = loanMap.get(c.loanId);
      const stf = c.staffId ? staffMap.get(c.staffId) : null;
      return {
        ...c,
        customerName: cust?.fullName || 'Customer',
        customerPhone: cust?.phone || '',
        customerAddress: cust?.address || '',
        loanNumber: loan?.loanNumber || 'Loan',
        loanPrincipal: loan?.principalAmount || 0,
        loanTotalPayable: loan?.totalPayable || 0,
        loanRemaining: loan
          ? Math.max(0, loan.totalPayable - loan.totalPaid)
          : 0,
        staffName: stf?.fullName || (c.isAutoDebit ? 'AutoPay Engine' : 'Direct'),
      };
    });
  } catch (error) {
    console.error('Failed to list collections:', error);
    throw new Error('Failed to retrieve collections.', { cause: error });
  }
}

export async function recordCollection(
  ownerUid: string,
  payload: {
    loanId: number;
    amount: number;
    penaltyAmount?: number;
    paymentMethod: string;
    upiRef?: string;
    collectionDate?: string;
    paymentStatus?: string;
    failureReason?: string;
    staffId?: number | null;
    notes?: string;
    isAutoDebit?: boolean;
  }
) {
  try {
    const result = await db.transaction(async (tx) => {
      const [loan] = await tx
        .select()
        .from(loans)
        .where(and(eq(loans.id, payload.loanId), eq(loans.ownerUid, ownerUid)))
        .limit(1);

      if (!loan) {
        throw new Error('Loan record not found.');
      }

      const [cust] = await tx
        .select()
        .from(customers)
        .where(eq(customers.id, loan.customerId))
        .limit(1);

      const dateStr = payload.collectionDate || getTodayIST();
      const amount = Math.max(1, Math.round(Number(payload.amount)));
      const penalty = Math.max(0, Math.round(Number(payload.penaltyAmount || 0)));
      const paymentStatus = payload.paymentStatus || 'success';

      // Proportional split of principal vs interest based on loan ratio
      const interestRatio =
        loan.totalPayable > 0 ? loan.totalInterest / loan.totalPayable : 0;
      const remainingInterest = Math.max(
        0,
        loan.totalInterest - loan.interestPaid
      );
      const remainingPrincipal = Math.max(
        0,
        loan.principalAmount - loan.principalPaid
      );

      let interestComponent = Math.min(
        remainingInterest,
        Math.round(amount * interestRatio)
      );
      let principalComponent = Math.min(
        remainingPrincipal,
        amount - interestComponent
      );
      // Adjust rounding remainder
      if (principalComponent + interestComponent < amount && remainingPrincipal > principalComponent) {
        principalComponent = Math.min(
          remainingPrincipal,
          amount - interestComponent
        );
      }

      const receiptNumber = `RCP-${dateStr.replace(/-/g, '')}-${String(
        Math.floor(100 + Math.random() * 899)
      )}`;

      const [insertedCollection] = await tx
        .insert(collections)
        .values({
          ownerUid,
          receiptNumber,
          loanId: loan.id,
          customerId: loan.customerId,
          staffId: payload.staffId ?? loan.staffId ?? null,
          collectionDate: dateStr,
          amount,
          principalComponent,
          interestComponent,
          penaltyAmount: penalty,
          paymentMethod: payload.paymentMethod,
          upiRef:
            payload.upiRef ||
            (payload.paymentMethod !== 'cash'
              ? `UTR${Date.now().toString().slice(-10)}`
              : null),
          paymentStatus,
          failureReason: payload.failureReason || null,
          isAutoDebit: Boolean(payload.isAutoDebit),
          notes: payload.notes || null,
        })
        .returning();

      if (paymentStatus === 'success') {
        const newPrincipalPaid = Math.min(
          loan.principalAmount,
          loan.principalPaid + principalComponent
        );
        const newInterestPaid = Math.min(
          loan.totalInterest,
          loan.interestPaid + interestComponent
        );
        const newTotalPaid = loan.totalPaid + amount;
        const isCompleted = newTotalPaid >= loan.totalPayable;
        const stepDays = getInstallmentStepDays(loan.loanType);
        const nextDue = isCompleted
          ? loan.endDate
          : addDays(
              loan.nextDueDate > dateStr ? loan.nextDueDate : dateStr,
              stepDays
            );

        await tx
          .update(loans)
          .set({
            principalPaid: newPrincipalPaid,
            interestPaid: newInterestPaid,
            totalPaid: newTotalPaid,
            nextDueDate: nextDue,
            status: isCompleted ? 'completed' : 'active',
          })
          .where(eq(loans.id, loan.id));

        if (cust) {
          const remainingBal = Math.max(0, loan.totalPayable - newTotalPaid);
          await tx.insert(notifications).values({
            ownerUid,
            customerId: cust.id,
            channel: 'whatsapp',
            recipientPhone: cust.phone,
            eventType: payload.isAutoDebit
              ? 'auto_debit_success'
              : 'payment_receipt',
            message: `Namaste ${cust.fullName}! Rs.${amount.toLocaleString('en-IN')} received for ${loan.loanNumber} (${receiptNumber}). Balance remaining: Rs.${remainingBal.toLocaleString('en-IN')}.`,
            status: 'delivered',
          });
        }
      }

      return insertedCollection;
    });

    return result;
  } catch (error) {
    console.error('Failed to record collection:', error);
    throw new Error('Failed to record collection payment.', { cause: error });
  }
}

export async function deleteCollection(ownerUid: string, collectionId: number) {
  try {
    await db.transaction(async (tx) => {
      const [col] = await tx
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.ownerUid, ownerUid)
          )
        )
        .limit(1);

      if (!col) return;

      if (col.paymentStatus === 'success') {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(eq(loans.id, col.loanId))
          .limit(1);

        if (loan) {
          const newTotalPaid = Math.max(0, loan.totalPaid - col.amount);
          await tx
            .update(loans)
            .set({
              principalPaid: Math.max(
                0,
                loan.principalPaid - col.principalComponent
              ),
              interestPaid: Math.max(
                0,
                loan.interestPaid - col.interestComponent
              ),
              totalPaid: newTotalPaid,
              status:
                newTotalPaid < loan.totalPayable && loan.status === 'completed'
                  ? 'active'
                  : loan.status,
            })
            .where(eq(loans.id, loan.id));
        }
      }

      await tx
        .delete(collections)
        .where(
          and(
            eq(collections.id, collectionId),
            eq(collections.ownerUid, ownerUid)
          )
        );
    });
    return { deleted: true };
  } catch (error) {
    console.error('Failed to delete collection:', error);
    throw new Error('Failed to delete collection entry.', { cause: error });
  }
}

export async function runAutoDebitBatch(
  ownerUid: string,
  options: {
    mode?: 'due_only' | 'all_active_mandates';
    simulateFailureLoanId?: number;
  } = {}
) {
  try {
    const today = getTodayIST();
    const mode = options.mode || 'due_only';

    const eligibleLoans = await db
      .select()
      .from(loans)
      .where(
        and(
          eq(loans.ownerUid, ownerUid),
          eq(loans.autoDebitEnabled, true)
        )
      );

    const targets = eligibleLoans.filter((l) => {
      if (l.status !== 'active' && l.status !== 'overdue') return false;
      if (mode === 'due_only') {
        return l.nextDueDate <= today;
      }
      return true;
    });

    const customerRows = await db
      .select()
      .from(customers)
      .where(eq(customers.ownerUid, ownerUid));
    const customerMap = new Map(customerRows.map((c) => [c.id, c]));

    const results: Array<{
      loanNumber: string;
      customerName: string;
      amount: number;
      status: string;
      utrNumber?: string;
    }> = [];

    for (const loan of targets) {
      const cust = customerMap.get(loan.customerId);
      const remaining = Math.max(0, loan.totalPayable - loan.totalPaid);
      const debitAmount = Math.min(loan.installmentAmount, remaining);
      if (debitAmount <= 0) continue;

      const isSimulatedFail = options.simulateFailureLoanId === loan.id;
      const utr = isSimulatedFail
        ? undefined
        : `NPCI${today.replace(/-/g, '').slice(2)}${Math.floor(10000 + Math.random() * 89999)}`;

      await recordCollection(ownerUid, {
        loanId: loan.id,
        amount: debitAmount,
        paymentMethod: 'auto_debit',
        upiRef: utr,
        collectionDate: today,
        paymentStatus: isSimulatedFail ? 'failed' : 'success',
        failureReason: isSimulatedFail
          ? 'Customer bank mandate declined (Insufficient balance)'
          : undefined,
        isAutoDebit: true,
        notes: 'Automated UPI AutoPay / e-Mandate batch collection',
      });

      await db.insert(autoDebitLogs).values({
        ownerUid,
        loanId: loan.id,
        customerId: loan.customerId,
        scheduledDate: today,
        amount: debitAmount,
        mandateRef: loan.mandateRef || 'UMRN-NPCI-AUTO',
        gateway: 'NPCI UPI AutoPay',
        status: isSimulatedFail ? 'failed' : 'success',
        utrNumber: utr || null,
        failureReason: isSimulatedFail
          ? 'Insufficient balance — auto-retry scheduled'
          : null,
      });

      if (isSimulatedFail && cust) {
        await db.insert(notifications).values({
          ownerUid,
          customerId: cust.id,
          channel: 'sms',
          recipientPhone: cust.phone,
          eventType: 'auto_debit_failed',
          message: `Alert: AutoPay debit of Rs.${debitAmount.toLocaleString('en-IN')} for ${loan.loanNumber} failed. Please maintain balance for tomorrow's retry.`,
          status: 'delivered',
        });
      }

      results.push({
        loanNumber: loan.loanNumber,
        customerName: cust?.fullName || 'Customer',
        amount: debitAmount,
        status: isSimulatedFail ? 'failed' : 'success',
        utrNumber: utr,
      });
    }

    await db
      .update(systemSettings)
      .set({ lastAutoRunDate: today, updatedAt: new Date() })
      .where(eq(systemSettings.ownerUid, ownerUid));

    return {
      processedCount: results.length,
      successCount: results.filter((r) => r.status === 'success').length,
      failedCount: results.filter((r) => r.status === 'failed').length,
      results,
      runDate: today,
    };
  } catch (error) {
    console.error('Failed to execute auto-debit batch:', error);
    throw new Error('Failed to run automated collection batch.', {
      cause: error,
    });
  }
}

export async function listAutoDebitLogs(ownerUid: string) {
  try {
    const [logs, loanRows, customerRows] = await Promise.all([
      db
        .select()
        .from(autoDebitLogs)
        .where(eq(autoDebitLogs.ownerUid, ownerUid))
        .orderBy(desc(autoDebitLogs.executedAt)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
    ]);

    const loanMap = new Map(loanRows.map((l) => [l.id, l]));
    const custMap = new Map(customerRows.map((c) => [c.id, c]));

    const mandateLoans = loanRows
      .filter((l) => l.autoDebitEnabled)
      .map((l) => ({
        ...l,
        customerName: custMap.get(l.customerId)?.fullName || 'Customer',
        customerPhone: custMap.get(l.customerId)?.phone || '',
        customerUpiId: custMap.get(l.customerId)?.upiId || '',
      }));

    return {
      logs: logs.map((log) => ({
        ...log,
        loanNumber: loanMap.get(log.loanId)?.loanNumber || 'Loan',
        customerName: custMap.get(log.customerId)?.fullName || 'Customer',
        customerUpiId: custMap.get(log.customerId)?.upiId || '',
      })),
      mandateLoans,
    };
  } catch (error) {
    console.error('Failed to fetch auto debit logs:', error);
    throw new Error('Failed to retrieve Auto-Debit logs.', { cause: error });
  }
}

export async function listExpenses(ownerUid: string) {
  try {
    const [rows, staffRows] = await Promise.all([
      db
        .select()
        .from(expenses)
        .where(eq(expenses.ownerUid, ownerUid))
        .orderBy(desc(expenses.expenseDate), desc(expenses.id)),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
    ]);

    const staffMap = new Map(staffRows.map((s) => [s.id, s]));
    return rows.map((e) => ({
      ...e,
      staffName: e.staffId ? staffMap.get(e.staffId)?.fullName || '-' : '-',
    }));
  } catch (error) {
    console.error('Failed to list expenses:', error);
    throw new Error('Failed to retrieve expenses.', { cause: error });
  }
}

export async function createExpense(
  ownerUid: string,
  payload: {
    expenseDate: string;
    category: string;
    title: string;
    amount: number;
    paymentMode: string;
    referenceNo?: string;
    staffId?: number | null;
    notes?: string;
  }
) {
  try {
    const [created] = await db
      .insert(expenses)
      .values({
        ownerUid,
        expenseDate: payload.expenseDate || getTodayIST(),
        category: payload.category,
        title: payload.title.trim(),
        amount: Math.max(1, Math.round(Number(payload.amount))),
        paymentMode: payload.paymentMode,
        referenceNo: payload.referenceNo?.trim() || null,
        staffId: payload.staffId || null,
        notes: payload.notes?.trim() || null,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create expense:', error);
    throw new Error('Failed to log expense.', { cause: error });
  }
}

export async function deleteExpense(ownerUid: string, expenseId: number) {
  try {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.ownerUid, ownerUid)));
    return { deleted: true };
  } catch (error) {
    console.error('Failed to delete expense:', error);
    throw new Error('Failed to delete expense.', { cause: error });
  }
}

export async function listStaff(ownerUid: string) {
  try {
    const [staffRows, collectionRows, loanRows] = await Promise.all([
      db
        .select()
        .from(staff)
        .where(eq(staff.ownerUid, ownerUid))
        .orderBy(desc(staff.id)),
      db.select().from(collections).where(eq(collections.ownerUid, ownerUid)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
    ]);

    return staffRows.map((s) => {
      const staffCols = collectionRows.filter(
        (c) => c.staffId === s.id && c.paymentStatus === 'success'
      );
      const totalCollected = staffCols.reduce((sum, c) => sum + c.amount, 0);
      const activeLoansHandled = loanRows.filter(
        (l) => l.staffId === s.id && l.status === 'active'
      ).length;
      return {
        ...s,
        totalCollected,
        collectionCount: staffCols.length,
        activeLoansHandled,
      };
    });
  } catch (error) {
    console.error('Failed to list staff:', error);
    throw new Error('Failed to retrieve staff members.', { cause: error });
  }
}

export async function createStaff(
  ownerUid: string,
  payload: {
    fullName: string;
    email: string;
    phone: string;
    role: string;
    assignedZone: string;
    monthlySalary: number;
    commissionRate: number;
    joinedDate?: string;
  }
) {
  try {
    const [created] = await db
      .insert(staff)
      .values({
        ownerUid,
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone.trim(),
        role: payload.role || 'collector',
        assignedZone: payload.assignedZone.trim(),
        monthlySalary: Math.max(0, Math.round(Number(payload.monthlySalary))),
        commissionRate: Number(payload.commissionRate || 1.5).toFixed(2),
        status: 'active',
        joinedDate: payload.joinedDate || getTodayIST(),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create staff member:', error);
    throw new Error('Failed to add staff member.', { cause: error });
  }
}

export async function updateStaff(
  ownerUid: string,
  staffId: number,
  payload: Partial<{
    fullName: string;
    role: string;
    assignedZone: string;
    monthlySalary: number;
    commissionRate: string;
    status: string;
  }>
) {
  try {
    const [updated] = await db
      .update(staff)
      .set(payload)
      .where(and(eq(staff.id, staffId), eq(staff.ownerUid, ownerUid)))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update staff:', error);
    throw new Error('Failed to update staff member.', { cause: error });
  }
}

export async function deleteStaff(ownerUid: string, staffId: number) {
  try {
    await db
      .delete(staff)
      .where(and(eq(staff.id, staffId), eq(staff.ownerUid, ownerUid)));
    return { deleted: true };
  } catch (error) {
    console.error('Failed to delete staff:', error);
    throw new Error('Failed to remove staff member.', { cause: error });
  }
}

export async function getAccountingSummary(ownerUid: string) {
  try {
    const [allLoans, allCollections, allExpenses, allCustomers] =
      await Promise.all([
        db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
        db
          .select()
          .from(collections)
          .where(eq(collections.ownerUid, ownerUid))
          .orderBy(desc(collections.collectionDate), desc(collections.id)),
        db
          .select()
          .from(expenses)
          .where(eq(expenses.ownerUid, ownerUid))
          .orderBy(desc(expenses.expenseDate)),
        db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
      ]);

    const custMap = new Map(allCustomers.map((c) => [c.id, c]));
    const loanMap = new Map(allLoans.map((l) => [l.id, l]));

    const successCols = allCollections.filter(
      (c) => c.paymentStatus === 'success'
    );

    const totalPrincipalDisbursed = allLoans.reduce(
      (s, l) => s + l.principalAmount,
      0
    );
    const totalPrincipalRecovered = allLoans.reduce(
      (s, l) => s + l.principalPaid,
      0
    );
    const totalInterestIncome = allLoans.reduce(
      (s, l) => s + l.interestPaid,
      0
    );
    const totalProcessingFees = allLoans.reduce(
      (s, l) => s + l.processingFee,
      0
    );
    const totalPenalties = successCols.reduce((s, c) => s + c.penaltyAmount, 0);
    const grossRevenue =
      totalInterestIncome + totalProcessingFees + totalPenalties;
    const totalOperatingExpenses = allExpenses.reduce(
      (s, e) => s + e.amount,
      0
    );
    const netProfit = grossRevenue - totalOperatingExpenses;

    // Channel breakdown (Cash vs UPI vs Bank vs Auto-Debit)
    const channelTotals = {
      cash: 0,
      upi: 0,
      bank_transfer: 0,
      auto_debit: 0,
    };
    for (const c of successCols) {
      if (c.paymentMethod === 'cash') channelTotals.cash += c.amount;
      else if (c.paymentMethod === 'bank_transfer')
        channelTotals.bank_transfer += c.amount;
      else if (c.paymentMethod === 'auto_debit' || c.isAutoDebit)
        channelTotals.auto_debit += c.amount;
      else channelTotals.upi += c.amount;
    }

    // Expense breakdown by category
    const expenseByCategory = new Map<string, number>();
    for (const e of allExpenses) {
      expenseByCategory.set(
        e.category,
        (expenseByCategory.get(e.category) || 0) + e.amount
      );
    }

    // Unified General Ledger entries (credits + debits)
    const ledgerEntries = [
      ...successCols.map((c) => ({
        id: `COL-${c.id}`,
        date: c.collectionDate,
        type: 'CREDIT' as const,
        account:
          c.paymentMethod === 'cash'
            ? 'Cash Drawer'
            : c.isAutoDebit
              ? 'NPCI AutoPay Settlement'
              : 'Bank / UPI A/C',
        particulars: `${custMap.get(c.customerId)?.fullName || 'Customer'} (${loanMap.get(c.loanId)?.loanNumber || 'Loan'})`,
        reference: c.receiptNumber,
        amount: c.amount,
      })),
      ...allExpenses.map((e) => ({
        id: `EXP-${e.id}`,
        date: e.expenseDate,
        type: 'DEBIT' as const,
        account: e.paymentMode === 'cash' ? 'Cash Drawer' : 'Bank / UPI A/C',
        particulars: e.title,
        reference: e.referenceNo || `EXP-${e.id}`,
        amount: e.amount,
      })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1));

    return {
      pnl: {
        totalPrincipalDisbursed,
        totalPrincipalRecovered,
        outstandingPrincipal: Math.max(
          0,
          totalPrincipalDisbursed - totalPrincipalRecovered
        ),
        totalInterestIncome,
        totalProcessingFees,
        totalPenalties,
        grossRevenue,
        totalOperatingExpenses,
        netProfit,
      },
      channelTotals,
      expenseBreakdown: Array.from(expenseByCategory.entries()).map(
        ([category, amount]) => ({ category, amount })
      ),
      ledgerEntries: ledgerEntries.slice(0, 60),
    };
  } catch (error) {
    console.error('Failed to generate accounting summary:', error);
    throw new Error('Failed to load accounting summary.', { cause: error });
  }
}

export async function listNotifications(ownerUid: string) {
  try {
    const [rows, custRows] = await Promise.all([
      db
        .select()
        .from(notifications)
        .where(eq(notifications.ownerUid, ownerUid))
        .orderBy(desc(notifications.sentAt))
        .limit(50),
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
    ]);
    const custMap = new Map(custRows.map((c) => [c.id, c]));
    return rows.map((n) => ({
      ...n,
      customerName: n.customerId
        ? custMap.get(n.customerId)?.fullName || 'Customer'
        : 'System',
    }));
  } catch (error) {
    console.error('Failed to list notifications:', error);
    throw new Error('Failed to load notifications.', { cause: error });
  }
}

export async function sendManualNotification(
  ownerUid: string,
  payload: {
    customerId: number;
    channel: 'whatsapp' | 'sms';
    message: string;
    eventType?: string;
  }
) {
  try {
    const [cust] = await db
      .select()
      .from(customers)
      .where(
        and(
          eq(customers.id, payload.customerId),
          eq(customers.ownerUid, ownerUid)
        )
      )
      .limit(1);

    if (!cust) throw new Error('Customer not found');

    const [created] = await db
      .insert(notifications)
      .values({
        ownerUid,
        customerId: cust.id,
        channel: payload.channel,
        recipientPhone: cust.phone,
        eventType: payload.eventType || 'due_reminder',
        message: payload.message.trim(),
        status: 'delivered',
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Failed to send notification:', error);
    throw new Error('Failed to dispatch notification.', { cause: error });
  }
}

export async function getSettings(ownerUid: string) {
  try {
    const [settings] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.ownerUid, ownerUid))
      .limit(1);

    if (settings) return settings;

    const [created] = await db
      .insert(systemSettings)
      .values({ ownerUid })
      .onConflictDoNothing()
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to get settings:', error);
    throw new Error('Failed to retrieve settings.', { cause: error });
  }
}

export async function updateSettings(
  ownerUid: string,
  payload: Partial<{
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
  }>
) {
  try {
    const [updated] = await db
      .update(systemSettings)
      .set({ ...payload, updatedAt: new Date() })
      .where(eq(systemSettings.ownerUid, ownerUid))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update settings:', error);
    throw new Error('Failed to update settings.', { cause: error });
  }
}

export async function exportCloudBackup(ownerUid: string) {
  try {
    const [
      custRows,
      staffRows,
      loanRows,
      colRows,
      expRows,
      logRows,
      notifRows,
      settingsRows,
    ] = await Promise.all([
      db.select().from(customers).where(eq(customers.ownerUid, ownerUid)),
      db.select().from(staff).where(eq(staff.ownerUid, ownerUid)),
      db.select().from(loans).where(eq(loans.ownerUid, ownerUid)),
      db.select().from(collections).where(eq(collections.ownerUid, ownerUid)),
      db.select().from(expenses).where(eq(expenses.ownerUid, ownerUid)),
      db
        .select()
        .from(autoDebitLogs)
        .where(eq(autoDebitLogs.ownerUid, ownerUid)),
      db
        .select()
        .from(notifications)
        .where(eq(notifications.ownerUid, ownerUid)),
      db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.ownerUid, ownerUid)),
    ]);

    await db
      .update(systemSettings)
      .set({ lastBackupAt: new Date() })
      .where(eq(systemSettings.ownerUid, ownerUid));

    return {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      workspaceOwnerUid: ownerUid,
      tables: {
        staff: staffRows,
        customers: custRows,
        loans: loanRows,
        collections: colRows,
        expenses: expRows,
        autoDebitLogs: logRows,
        notifications: notifRows,
        systemSettings: settingsRows,
      },
    };
  } catch (error) {
    console.error('Failed to export backup:', error);
    throw new Error('Failed to create cloud backup snapshot.', { cause: error });
  }
}

export async function resetWorkspaceData(ownerUid: string) {
  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(notifications)
        .where(eq(notifications.ownerUid, ownerUid));
      await tx
        .delete(autoDebitLogs)
        .where(eq(autoDebitLogs.ownerUid, ownerUid));
      await tx.delete(collections).where(eq(collections.ownerUid, ownerUid));
      await tx.delete(expenses).where(eq(expenses.ownerUid, ownerUid));
      await tx.delete(loans).where(eq(loans.ownerUid, ownerUid));
      await tx.delete(customers).where(eq(customers.ownerUid, ownerUid));
      await tx.delete(staff).where(eq(staff.ownerUid, ownerUid));
    });
    return { reset: true };
  } catch (error) {
    console.error('Failed to reset workspace:', error);
    throw new Error('Failed to clear workspace records.', { cause: error });
  }
}

export async function loadSamplePortfolio(ownerUid: string) {
  try {
    const seeded = await seedWorkspaceIfEmpty(ownerUid);
    return { seeded };
  } catch (error) {
    console.error('Failed to load sample portfolio:', error);
    throw new Error('Failed to load sample portfolio.', { cause: error });
  }
}
