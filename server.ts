import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { AuthRequest, requireAuth, requireRole } from './src/middleware/auth.ts';
import {
  createCustomer,
  createExpense,
  createLoan,
  createStaff,
  deleteCollection,
  deleteCustomer,
  deleteExpense,
  deleteLoan,
  deleteStaff,
  exportCloudBackup,
  getAccountingSummary,
  getDashboardOverview,
  getSettings,
  listAutoDebitLogs,
  listCollections,
  listCustomers,
  listExpenses,
  listLoans,
  listNotifications,
  listStaff,
  loadSamplePortfolio,
  maybeRunScheduledAutoDebit,
  recordCollection,
  resetWorkspaceData,
  runAutoDebitBatch,
  sendManualNotification,
  toggleLoanAutoDebit,
  updateCustomer,
  updateLoanStatus,
  updateSettings,
  updateStaff,
} from './src/db/finance.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '5mb' }));

  // Current authenticated user profile
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ user: req.appUser });
  });

  // Main Admin Dashboard Overview
  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ownerUid = req.appUser!.workspaceOwnerUid;
      await maybeRunScheduledAutoDebit(ownerUid);
      const data = await getDashboardOverview(ownerUid);
      res.json(data);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to load dashboard';
      res.status(500).json({ error: msg });
    }
  });

  // Customers CRUD
  app.get('/api/customers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listCustomers(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to list customers';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/customers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { fullName, phone, address } = req.body || {};
      if (!fullName || !phone || !address) {
        return res
          .status(400)
          .json({ error: 'Full name, phone, and address are required.' });
      }
      const created = await createCustomer(
        req.appUser!.workspaceOwnerUid,
        req.body
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to create customer';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/customers/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id))
        return res.status(400).json({ error: 'Invalid customer ID' });
      const updated = await updateCustomer(
        req.appUser!.workspaceOwnerUid,
        id,
        req.body
      );
      res.json(updated);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to update customer';
      res.status(500).json({ error: msg });
    }
  });

  app.delete(
    '/api/customers/:id',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isFinite(id))
          return res.status(400).json({ error: 'Invalid customer ID' });
        const result = await deleteCustomer(req.appUser!.workspaceOwnerUid, id);
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to delete customer';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Loans Management
  app.get('/api/loans', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listLoans(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to list loans';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/loans', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { customerId, principalAmount, interestRate, tenureDays, loanType } =
        req.body || {};
      if (
        !customerId ||
        !principalAmount ||
        interestRate === undefined ||
        !tenureDays ||
        !loanType
      ) {
        return res.status(400).json({
          error:
            'Customer, loan type, principal amount, interest rate, and tenure are required.',
        });
      }
      const created = await createLoan(
        req.appUser!.workspaceOwnerUid,
        req.body
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to create loan';
      res.status(500).json({ error: msg });
    }
  });

  app.patch(
    '/api/loans/:id/auto-debit',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const { enabled, mandateRef } = req.body || {};
        const updated = await toggleLoanAutoDebit(
          req.appUser!.workspaceOwnerUid,
          id,
          Boolean(enabled),
          mandateRef
        );
        res.json(updated);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to update mandate';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.patch(
    '/api/loans/:id/status',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const { status } = req.body || {};
        if (!status)
          return res.status(400).json({ error: 'Status is required' });
        const updated = await updateLoanStatus(
          req.appUser!.workspaceOwnerUid,
          id,
          status
        );
        res.json(updated);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to update status';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.delete(
    '/api/loans/:id',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const result = await deleteLoan(req.appUser!.workspaceOwnerUid, id);
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to delete loan';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Collections & Receipts
  app.get('/api/collections', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listCollections(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to list collections';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/collections', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { loanId, amount, paymentMethod } = req.body || {};
      if (!loanId || !amount || !paymentMethod) {
        return res
          .status(400)
          .json({ error: 'Loan, amount, and payment method are required.' });
      }
      const created = await recordCollection(
        req.appUser!.workspaceOwnerUid,
        req.body
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to record collection';
      res.status(500).json({ error: msg });
    }
  });

  app.delete(
    '/api/collections/:id',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const result = await deleteCollection(
          req.appUser!.workspaceOwnerUid,
          id
        );
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error
            ? error.message
            : 'Failed to delete collection';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Auto-Debit / Recurring Payment Scheduler & Console
  app.get('/api/auto-debit', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await listAutoDebitLogs(req.appUser!.workspaceOwnerUid);
      res.json(data);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to fetch auto-debit logs';
      res.status(500).json({ error: msg });
    }
  });

  app.post(
    '/api/auto-debit/run',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const { mode, simulateFailureLoanId } = req.body || {};
        const result = await runAutoDebitBatch(
          req.appUser!.workspaceOwnerUid,
          { mode, simulateFailureLoanId }
        );
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error
            ? error.message
            : 'Failed to execute auto-debit batch';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Expenses
  app.get('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listExpenses(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to list expenses';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { category, title, amount, paymentMode } = req.body || {};
      if (!category || !title || !amount || !paymentMode) {
        return res.status(400).json({
          error: 'Category, title, amount, and payment mode are required.',
        });
      }
      const created = await createExpense(
        req.appUser!.workspaceOwnerUid,
        req.body
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to create expense';
      res.status(500).json({ error: msg });
    }
  });

  app.delete(
    '/api/expenses/:id',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const result = await deleteExpense(req.appUser!.workspaceOwnerUid, id);
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to delete expense';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Staff Management
  app.get('/api/staff', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listStaff(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to list staff';
      res.status(500).json({ error: msg });
    }
  });

  app.post(
    '/api/staff',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const { fullName, email, phone, assignedZone } = req.body || {};
        if (!fullName || !email || !phone || !assignedZone) {
          return res.status(400).json({
            error: 'Full name, email, phone, and zone are required.',
          });
        }
        const created = await createStaff(
          req.appUser!.workspaceOwnerUid,
          req.body
        );
        res.status(201).json(created);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to add staff member';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.patch(
    '/api/staff/:id',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const updated = await updateStaff(
          req.appUser!.workspaceOwnerUid,
          id,
          req.body
        );
        res.json(updated);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to update staff';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.delete(
    '/api/staff/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const result = await deleteStaff(req.appUser!.workspaceOwnerUid, id);
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to delete staff';
        res.status(500).json({ error: msg });
      }
    }
  );

  // Accounting & Ledger
  app.get('/api/accounting', requireAuth, async (req: AuthRequest, res) => {
    try {
      const summary = await getAccountingSummary(
        req.appUser!.workspaceOwnerUid
      );
      res.json(summary);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to load accounting summary';
      res.status(500).json({ error: msg });
    }
  });

  // Notifications (WhatsApp & SMS)
  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await listNotifications(req.appUser!.workspaceOwnerUid);
      res.json(rows);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to load notifications';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { customerId, channel, message } = req.body || {};
      if (!customerId || !channel || !message) {
        return res
          .status(400)
          .json({ error: 'Customer, channel, and message are required.' });
      }
      const created = await sendManualNotification(
        req.appUser!.workspaceOwnerUid,
        req.body
      );
      res.status(201).json(created);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to send notification';
      res.status(500).json({ error: msg });
    }
  });

  // Settings & Cloud Backup
  app.get('/api/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const settings = await getSettings(req.appUser!.workspaceOwnerUid);
      res.json(settings);
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Failed to load settings';
      res.status(500).json({ error: msg });
    }
  });

  app.patch(
    '/api/settings',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const updated = await updateSettings(
          req.appUser!.workspaceOwnerUid,
          req.body
        );
        res.json(updated);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to update settings';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.get(
    '/api/backup/export',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req: AuthRequest, res) => {
      try {
        const backup = await exportCloudBackup(req.appUser!.workspaceOwnerUid);
        res.json(backup);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to export backup';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/workspace/reset',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const result = await resetWorkspaceData(req.appUser!.workspaceOwnerUid);
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Failed to reset workspace';
        res.status(500).json({ error: msg });
      }
    }
  );

  app.post(
    '/api/workspace/seed',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const result = await loadSamplePortfolio(
          req.appUser!.workspaceOwnerUid
        );
        res.json(result);
      } catch (error: unknown) {
        const msg =
          error instanceof Error
            ? error.message
            : 'Failed to load sample portfolio';
        res.status(500).json({ error: msg });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
