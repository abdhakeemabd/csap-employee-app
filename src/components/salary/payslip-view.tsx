"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { usePayslip } from "@/lib/api/hooks";
import { ErrorState, PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { downloadPayslipPdf } from "@/lib/api/download";
import { money, toNumber } from "@/lib/format";

export function PayslipView() {
  const sp = useSearchParams();
  const year = Number(sp.get("year")) || undefined;
  const month = Number(sp.get("month")) || undefined;
  const q = usePayslip(year, month);
  const [busy, setBusy] = useState(false);
  const p = q.data?.data;
  const sym = p?.currency_symbol || "₹";
  const m = (v: unknown) => money(v, { decimals: true, symbol: "" });

  return (
    <div>
      <PageHeader
        back="/salary"
        title="Payslip"
        subtitle={p ? `${p.month_name} ${p.payroll_year}` : undefined}
        className="no-print"
        actions={
          p && (
            <>
              <Button variant="pill" size="xl" className="px-5" onClick={() => window.print()}><Printer strokeWidth={1.75} /> <span className="hidden sm:inline">Print</span></Button>
              {!p.is_estimated && (
                <Button
                  variant="white"
                  size="xl"
                  className="px-6"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await downloadPayslipPdf(p.payroll_year, p.payroll_month);
                    } catch (e) {
                      toast.error(errorMessage(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? <Loader2 className="animate-spin" /> : <Download strokeWidth={1.75} />} <span className="hidden sm:inline">Download PDF</span>
                </Button>
              )}
            </>
          )
        }
      />

      {q.isLoading && <Skeleton className="mx-auto h-[30rem] max-w-3xl rounded-[28px]" />}
      {q.isError && <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />}

      {p && (
        <FadeIn className="print-area mx-auto max-w-3xl overflow-hidden rounded-[28px] border border-white/[0.08] bg-white text-zinc-800 shadow-2xl shadow-black/40">
          <div className="bg-hero px-5 py-6 text-white sm:px-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-base font-bold sm:text-lg">{p.company_name}</p>
                <p className="mt-1 max-w-sm text-xs text-white/80">{p.company_address}</p>
              </div>
              <div className="text-right">
                <p className="text-xs tracking-widest text-white/70 uppercase">Payslip</p>
                <p className="text-sm font-semibold sm:text-base">{p.month_name} {p.payroll_year}</p>
                {p.is_estimated && <p className="mt-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase">Estimated</p>}
              </div>
            </div>
          </div>

          <div className="grid gap-x-8 gap-y-3 border-b border-zinc-100 px-5 py-5 text-xs sm:grid-cols-2 sm:px-8 sm:text-[13px]">
            <Row k="Employee" v={p.employee_name} />
            <Row k="Employee ID" v={p.employee_code} />
            <Row k="Designation" v={p.job_role} />
            <Row k="Date of joining" v={p.date_of_joining} />
            <Row k="Pay period" v={p.pay_period} />
            <Row k="Payment mode" v={p.payment_mode} />
            {p.pf_number && <Row k={p.pf_label || "PF No."} v={p.pf_number} />}
            {!p.is_wage_paid ? (
              <>
                <Row k="Working days" v={String(Number(p.working_days ?? 0))} />
                <Row k="Payable days" v={String(Number(p.payable_days ?? 0))} />
                <Row k="LOP days" v={String(Number(p.lop_days ?? 0))} />
              </>
            ) : (
              <>
                <Row k="Duty days" v={String(p.total_duty_days ?? 0)} />
                <Row k="Worked hours" v={p.total_worked_hours_display ?? "—"} />
                <Row k="Overtime" v={p.total_overtime_hours_display ?? "—"} />
              </>
            )}
          </div>

          <div className="grid gap-0 sm:grid-cols-2">
            <Column title="Earnings" lines={p.earnings} total={p.total_earnings} totalLabel="Gross Earnings" fmt={m} sym={sym} />
            <Column title="Deductions" lines={[...p.deductions, ...(toNumber(p.advance_salary_deduction) > 0 && !p.deductions.some((d) => /advance/i.test(d.name)) ? [{ name: "Advance Paid", amount: p.advance_salary_deduction }] : [])]} total={String(toNumber(p.total_deductions) + (toNumber(p.advance_salary_deduction) > 0 && !p.deductions.some((d) => /advance/i.test(d.name)) ? toNumber(p.advance_salary_deduction) : 0))} totalLabel="Total Deductions" fmt={m} sym={sym} border />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-violet-50 px-5 py-4 sm:px-8">
            <div>
              <p className="text-xs font-semibold tracking-wider text-violet-700 uppercase">Net Salary</p>
              <p className="text-xs text-zinc-500">{p.salary_in_words}</p>
            </div>
            <p className="text-[28px] font-semibold tracking-[-0.02em] text-violet-700 tabular">{sym}{m(p.total_net_pay)}</p>
          </div>
          <p className="px-5 py-3 text-center text-[10px] text-zinc-400 sm:px-8">
            {p.is_estimated
              ? "This is an estimated amount based on current attendance and payroll data. It may change after final payroll processing."
              : `Generated on ${p.generated_date}. This is a system-generated payslip.`}
          </p>
        </FadeIn>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-dashed border-zinc-100 pb-2 sm:block sm:border-0 sm:pb-0">
      <p className="text-xs text-zinc-500">{k}</p>
      <p className="font-medium">{v || "—"}</p>
    </div>
  );
}

function Column({ title, lines, total, totalLabel, fmt, sym, border }: { title: string; lines: { name: string; amount: string }[]; total: string; totalLabel: string; fmt: (v: unknown) => string; sym: string; border?: boolean }) {
  return (
    <div className={border ? "border-t border-zinc-100 sm:border-t-0 sm:border-l" : ""}>
      <p className="bg-zinc-50 px-5 py-3 text-xs font-semibold tracking-wider text-zinc-500 uppercase sm:px-8">{title}</p>
      <div className="space-y-2 px-5 py-3 text-xs sm:px-8 sm:text-[13px]">
        {lines.length === 0 && <p className="text-zinc-400">None</p>}
        {lines.map((l) => (
          <div key={l.name} className="flex justify-between gap-3">
            <span className="text-zinc-600">{l.name}</span>
            <span className="tabular">{fmt(l.amount)}</span>
          </div>
        ))}
      </div>
      <div className="flex justify-between border-t border-zinc-100 px-5 py-3 text-sm font-semibold sm:px-8">
        <span>{totalLabel}</span>
        <span className="tabular">{sym}{fmt(total)}</span>
      </div>
    </div>
  );
}
