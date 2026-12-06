import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('admin'), // 'admin' | 'manager' | 'collector'
  workspaceOwnerUid: text('workspace_owner_uid').notNull(),
  phone: text('phone'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const staff = pgTable('staff', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  role: text('role').notNull().default('collector'), // 'admin' | 'manager' | 'collector'
  assignedZone: text('assigned_zone').notNull().default('Central Market'),
  monthlySalary: integer('monthly_salary').notNull().default(18000),
  commissionRate: numeric('commission_rate', { precision: 5, scale: 2 })
    .notNull()
    .default('1.50'),
  status: text('status').notNull().default('active'), // 'active' | 'inactive'
  joinedDate: text('joined_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  customerCode: text('customer_code').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  altPhone: text('alt_phone'),
  email: text('email'),
  address: text('address').notNull(),
  city: text('city').notNull().default('Chennai'),
  aadhaarLast4: text('aadhaar_last4'),
  panNumber: text('pan_number'),
  upiId: text('upi_id'),
  bankAccount: text('bank_account'),
  ifscCode: text('ifsc_code'),
  assignedStaffId: integer('assigned_staff_id').references(() => staff.id, {
    onDelete: 'set null',
  }),
  kycVerified: boolean('kyc_verified').notNull().default(true),
  status: text('status').notNull().default('active'), // 'active' | 'inactive' | 'defaulted'
  createdAt: timestamp('created_at').defaultNow(),
});

export const loans = pgTable('loans', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  loanNumber: text('loan_number').notNull(),
  customerId: integer('customer_id')
    .references(() => customers.id, { onDelete: 'cascade' })
    .notNull(),
  staffId: integer('staff_id').references(() => staff.id, {
    onDelete: 'set null',
  }),
  loanType: text('loan_type').notNull().default('daily_collection'), // 'daily_collection' | 'weekly_emi' | 'monthly_emi' | 'business_micro'
  principalAmount: integer('principal_amount').notNull(),
  interestRate: numeric('interest_rate', { precision: 5, scale: 2 }).notNull(),
  interestType: text('interest_type').notNull().default('flat'), // 'flat' | 'reducing'
  tenureDays: integer('tenure_days').notNull(),
  installmentAmount: integer('installment_amount').notNull(),
  totalInterest: integer('total_interest').notNull(),
  totalPayable: integer('total_payable').notNull(),
  disbursedAmount: integer('disbursed_amount').notNull(),
  processingFee: integer('processing_fee').notNull().default(0),
  principalPaid: integer('principal_paid').notNull().default(0),
  interestPaid: integer('interest_paid').notNull().default(0),
  totalPaid: integer('total_paid').notNull().default(0),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  nextDueDate: text('next_due_date').notNull(),
  autoDebitEnabled: boolean('auto_debit_enabled').notNull().default(false),
  mandateRef: text('mandate_ref'),
  upiMandateId: text('upi_mandate_id'),
  status: text('status').notNull().default('active'), // 'active' | 'completed' | 'overdue' | 'closed'
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const collections = pgTable('collections', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  receiptNumber: text('receipt_number').notNull(),
  loanId: integer('loan_id')
    .references(() => loans.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id')
    .references(() => customers.id, { onDelete: 'cascade' })
    .notNull(),
  staffId: integer('staff_id').references(() => staff.id, {
    onDelete: 'set null',
  }),
  collectionDate: text('collection_date').notNull(),
  amount: integer('amount').notNull(),
  principalComponent: integer('principal_component').notNull(),
  interestComponent: integer('interest_component').notNull(),
  penaltyAmount: integer('penalty_amount').notNull().default(0),
  paymentMethod: text('payment_method').notNull().default('cash'), // 'cash' | 'upi' | 'bank_transfer' | 'auto_debit' | 'razorpay_upi'
  upiRef: text('upi_ref'),
  paymentStatus: text('payment_status').notNull().default('success'), // 'success' | 'failed' | 'pending'
  failureReason: text('failure_reason'),
  isAutoDebit: boolean('is_auto_debit').notNull().default(false),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const autoDebitLogs = pgTable('auto_debit_logs', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  loanId: integer('loan_id')
    .references(() => loans.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id')
    .references(() => customers.id, { onDelete: 'cascade' })
    .notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  amount: integer('amount').notNull(),
  mandateRef: text('mandate_ref').notNull(),
  gateway: text('gateway').notNull().default('NPCI UPI AutoPay'),
  status: text('status').notNull().default('success'), // 'success' | 'failed' | 'retry_scheduled'
  utrNumber: text('utr_number'),
  failureReason: text('failure_reason'),
  executedAt: timestamp('executed_at').defaultNow(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  expenseDate: text('expense_date').notNull(),
  category: text('category').notNull(), // 'staff_salary' | 'office_rent' | 'field_travel' | 'utilities' | 'software_sms' | 'bank_charges' | 'other'
  title: text('title').notNull(),
  amount: integer('amount').notNull(),
  paymentMode: text('payment_mode').notNull().default('upi'),
  referenceNo: text('reference_no'),
  staffId: integer('staff_id').references(() => staff.id, {
    onDelete: 'set null',
  }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  customerId: integer('customer_id').references(() => customers.id, {
    onDelete: 'cascade',
  }),
  channel: text('channel').notNull().default('whatsapp'), // 'whatsapp' | 'sms'
  recipientPhone: text('recipient_phone').notNull(),
  eventType: text('event_type').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('delivered'),
  sentAt: timestamp('sent_at').defaultNow(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull().unique(),
  businessName: text('business_name')
    .notNull()
    .default('DhanFlow Finance Pvt. Ltd.'),
  businessUpiId: text('business_upi_id')
    .notNull()
    .default('dhanflow.collections@icici'),
  gstNumber: text('gst_number').default('33AAACD1234F1Z5'),
  businessPhone: text('business_phone').default('+91 98401 55210'),
  businessAddress: text('business_address').default(
    '42 Anna Salai, Teynampet, Chennai 600018'
  ),
  autoDebitEnabled: boolean('auto_debit_enabled').notNull().default(true),
  autoDebitRunTime: text('auto_debit_run_time').notNull().default('09:00'),
  autoRetryFailed: boolean('auto_retry_failed').notNull().default(true),
  smsNotificationsEnabled: boolean('sms_notifications_enabled')
    .notNull()
    .default(true),
  whatsappNotificationsEnabled: boolean('whatsapp_notifications_enabled')
    .notNull()
    .default(true),
  lastAutoRunDate: text('last_auto_run_date'),
  lastBackupAt: timestamp('last_backup_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const customersRelations = relations(customers, ({ one, many }) => ({
  assignedStaff: one(staff, {
    fields: [customers.assignedStaffId],
    references: [staff.id],
  }),
  loans: many(loans),
  collections: many(collections),
}));

export const loansRelations = relations(loans, ({ one, many }) => ({
  customer: one(customers, {
    fields: [loans.customerId],
    references: [customers.id],
  }),
  staff: one(staff, {
    fields: [loans.staffId],
    references: [staff.id],
  }),
  collections: many(collections),
  autoDebitLogs: many(autoDebitLogs),
}));

export const collectionsRelations = relations(collections, ({ one }) => ({
  loan: one(loans, {
    fields: [collections.loanId],
    references: [loans.id],
  }),
  customer: one(customers, {
    fields: [collections.customerId],
    references: [customers.id],
  }),
  staff: one(staff, {
    fields: [collections.staffId],
    references: [staff.id],
  }),
}));
