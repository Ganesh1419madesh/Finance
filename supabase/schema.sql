-- DhanFlow PostgreSQL schema. Run in the Supabase SQL Editor on a new project.
-- The Express server connects with DATABASE_URL; do not expose these tables via
-- anon/authenticated API policies unless you add and test tenant-scoped policies.

BEGIN;

CREATE TABLE IF NOT EXISTS public.users (
  id serial PRIMARY KEY,
  uid text NOT NULL UNIQUE,
  email text NOT NULL,
  name text NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  workspace_owner_uid text NOT NULL,
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.staff (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  role text NOT NULL DEFAULT 'collector',
  assigned_zone text NOT NULL DEFAULT 'Central Market',
  monthly_salary integer NOT NULL DEFAULT 18000,
  commission_rate numeric(5, 2) NOT NULL DEFAULT 1.50,
  status text NOT NULL DEFAULT 'active',
  joined_date text NOT NULL,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customers (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  customer_code text NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  alt_phone text,
  email text,
  address text NOT NULL,
  city text NOT NULL DEFAULT 'Chennai',
  aadhaar_last4 text,
  pan_number text,
  upi_id text,
  bank_account text,
  ifsc_code text,
  assigned_staff_id integer REFERENCES public.staff(id) ON DELETE SET NULL,
  kyc_verified boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active',
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.loans (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  loan_number text NOT NULL,
  customer_id integer NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  staff_id integer REFERENCES public.staff(id) ON DELETE SET NULL,
  loan_type text NOT NULL DEFAULT 'daily_collection',
  principal_amount integer NOT NULL,
  interest_rate numeric(5, 2) NOT NULL,
  interest_type text NOT NULL DEFAULT 'flat',
  tenure_days integer NOT NULL,
  installment_amount integer NOT NULL,
  total_interest integer NOT NULL,
  total_payable integer NOT NULL,
  disbursed_amount integer NOT NULL,
  processing_fee integer NOT NULL DEFAULT 0,
  principal_paid integer NOT NULL DEFAULT 0,
  interest_paid integer NOT NULL DEFAULT 0,
  total_paid integer NOT NULL DEFAULT 0,
  start_date text NOT NULL,
  end_date text NOT NULL,
  next_due_date text NOT NULL,
  auto_debit_enabled boolean NOT NULL DEFAULT false,
  mandate_ref text,
  upi_mandate_id text,
  status text NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.collections (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  receipt_number text NOT NULL,
  loan_id integer NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  customer_id integer NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  staff_id integer REFERENCES public.staff(id) ON DELETE SET NULL,
  collection_date text NOT NULL,
  amount integer NOT NULL,
  principal_component integer NOT NULL,
  interest_component integer NOT NULL,
  penalty_amount integer NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'cash',
  upi_ref text,
  payment_status text NOT NULL DEFAULT 'success',
  failure_reason text,
  is_auto_debit boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.auto_debit_logs (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  loan_id integer NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  customer_id integer NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  scheduled_date text NOT NULL,
  amount integer NOT NULL,
  mandate_ref text NOT NULL,
  gateway text NOT NULL DEFAULT 'NPCI UPI AutoPay',
  status text NOT NULL DEFAULT 'success',
  utr_number text,
  failure_reason text,
  executed_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  expense_date text NOT NULL,
  category text NOT NULL,
  title text NOT NULL,
  amount integer NOT NULL,
  payment_mode text NOT NULL DEFAULT 'upi',
  reference_no text,
  staff_id integer REFERENCES public.staff(id) ON DELETE SET NULL,
  notes text,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL,
  customer_id integer REFERENCES public.customers(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'whatsapp',
  recipient_phone text NOT NULL,
  event_type text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'delivered',
  sent_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  id serial PRIMARY KEY,
  owner_uid text NOT NULL UNIQUE,
  business_name text NOT NULL DEFAULT 'DhanFlow Finance Pvt. Ltd.',
  business_upi_id text NOT NULL DEFAULT 'dhanflow.collections@icici',
  gst_number text DEFAULT '33AAACD1234F1Z5',
  business_phone text DEFAULT '+91 98401 55210',
  business_address text DEFAULT '42 Anna Salai, Teynampet, Chennai 600018',
  auto_debit_enabled boolean NOT NULL DEFAULT true,
  auto_debit_run_time text NOT NULL DEFAULT '09:00',
  auto_retry_failed boolean NOT NULL DEFAULT true,
  sms_notifications_enabled boolean NOT NULL DEFAULT true,
  whatsapp_notifications_enabled boolean NOT NULL DEFAULT true,
  last_auto_run_date text,
  last_backup_at timestamp,
  updated_at timestamp DEFAULT now()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auto_debit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

COMMIT;
