import { ShieldCheck, Landmark, Repeat, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function LoginScreen() {
  const { signInWithGoogle, loading, authError } = useAuth();

  return (
    <div className="min-h-screen bg-[#EAF7EC] text-[#1F2937] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 border border-[#DCEBDD] rounded-2xl overflow-hidden bg-white shadow-xl shadow-green-900/5">
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#DCEBDD]">
          <div>
            <div className="font-display text-xl font-bold tracking-tight text-[#166534]">
              DhanFlow
            </div>
            <h1 className="mt-6 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] leading-tight">
              Daily Finance Management &amp; Automated Collection System
            </h1>
            <p className="mt-3 text-sm text-[#64748B] leading-relaxed max-w-md">
              Built for Indian micro-finance, daily collection, and lending operations. Manage borrowers, interest schedules, UPI AutoPay mandates, field staff, and accounting in real time.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#DCEBDD]">
            <div className="flex items-start gap-3">
              <Landmark className="w-4 h-4 text-[#166534] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#1F2937]">
                  INR Loan &amp; Interest Engine
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Daily, weekly, and monthly flat or reducing schedules
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Repeat className="w-4 h-4 text-[#166534] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#1F2937]">
                  UPI AutoPay &amp; e-Mandates
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Scheduled recurring debits with automatic retry logs
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-[#166534] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#1F2937]">
                  PDF Receipts &amp; Excel Ledgers
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Instant A5 tax receipts and full P&amp;L workbooks
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#166534] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs font-semibold text-[#1F2937]">
                  Role-Based Access Control
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">
                  Admin, manager, and field collector permissions
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-[#F3FAF4]">
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            Sign in to Workspace
          </h2>
          <p className="mt-1.5 text-xs text-[#64748B]">
            Authenticate with your Google account to access your PostgreSQL finance ledger.
          </p>

          {authError && (
            <div className="mt-4 p-3 rounded-lg border border-red-500/40 bg-red-50 text-xs text-red-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={signInWithGoogle}
            className="mt-6 w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            <span>{loading ? 'Verifying Session...' : 'Continue with Google'}</span>
          </button>

          <p className="mt-5 text-xs text-[#64748B] leading-relaxed">
            New workspaces initialize with sample Indian portfolio records in PostgreSQL so you can test workflows immediately.
          </p>
        </div>
      </div>
    </div>
  );
}
