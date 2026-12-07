"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, FileText, HandCoins, Info, Plus, Receipt } from "lucide-react";
import { useFeatures, useFinancialHistory, usePayslip } from "@/lib/api/hooks";
import { EmptyState, ErrorState, PageHeader, StatusPill, Surface } from "@/components/shared/page";
import { Segmented } from "@/components/shared/segmented";
import { ChoiceSelect } from "@/components/shared/choice-select";
import { AdvanceSalaryDialog } from "@/components/requests/dialogs";
import { WalletArt } from "./wallet-art";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { money, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function SalaryView() {
  const features = useFeatures();
  const [period, setPeriod] = useState<string>(""); // "" = latest
  const [tab, setTab] = useState<"payments" | "advances">("payments");
  const [advOpen, setAdvOpen] = useState(false);
  const [y, m] = period ? period.split("-").map(Number) : [undefined, undefined];
  const slip = usePayslip(y, m);
  const history = useFinancialHistory();
  const p = slip.data?.data;

  const periodOptions = useMemo(() => {
    const now = new Date();
    const opts = new Map<string, string>();
    opts.set(`${now.getFullYear()}-${now.getMonth() + 1}`, `${MONTHS[now.getMonth()].slice(0, 3)} ${now.getFullYear()}`);
    slip.data?.available_months.forEach((a) => opts.set(`${a.year}-${a.month}`, `${MONTHS[a.month - 1].slice(0, 3)} ${a.year}`));
    return [...opts.entries()].map(([value, label]) => ({ value, label }));
  }, [slip.data?.available_months]);

  const currentValue = period || (p ? `${p.payroll_year}-${p.payroll_month}` : "");

  return (
    <div>
      <PageHeader
        title="Salary Details"
        actions={<ChoiceSelect className="h-9 w-32 rounded-lg text-xs" value={currentValue} onChange={setPeriod} options={periodOptions} placeholder="Month" />}
      />

      {features.advance_salary_request && (
        <button
          type="button"
          onClick={() => setAdvOpen(true)}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-md shadow-primary/25 transition-colors hover:bg-primary/90 active:scale-[0.98] sm:w-auto mb-4"
        >
          <Plus className="size-4" /> Request Advance Salary
        </button>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Net salary */}
        <div className="min-w-0 space-y-3">
          {slip.isLoading && <Skeleton className="h-44 rounded-2xl" />}
          {slip.isError && (
            <Surface className="p-5 text-center">
              <p className="text-sm font-semibold">Payroll not generated yet</p>
              <p className="mt-1 text-xs text-muted-foreground">{errorMessage(slip.error)}</p>
            </Surface>
          )}
          {p && (
            <motion.div key={currentValue} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-hero relative overflow-hidden rounded-2xl p-4 text-white shadow-xl shadow-primary/20 sm:p-5">
              <div className="absolute -right-10 -bottom-16 size-44 rounded-full bg-fuchsia-300/25 blur-3xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-white/75">Net Salary · {p.month_name} {p.payroll_year}</p>
                  <p className="mt-1.5 text-3xl font-bold tabular sm:text-4xl">
                    <span className="mr-1 text-lg text-white/70">{p.currency_symbol || "₹"}</span>
                    {money(p.total_net_pay, { symbol: "" })}
                  </p>
                  <p className="mt-1 text-[11px] text-white/70">Pay period {p.pay_period}</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase backdrop-blur">
                  {p.is_estimated ? "Estimated" : p.status}
                </span>
              </div>
              {p.is_estimated && (
                <p className="relative mt-3 flex gap-2 rounded-xl bg-black/20 p-2.5 text-[11px] text-white/85">
                  <Info className="mt-px size-3.5 shrink-0" />
                  This is an ESTIMATED amount based on current attendance and payroll data. It may change after final payroll processing.
                </p>
              )}
              <div className="relative mt-4 flex flex-wrap gap-2">
                {!p.is_estimated && (
                  <Link href={`/salary/payslip?year=${p.payroll_year}&month=${p.payroll_month}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-xs font-semibold text-violet-700 transition-transform hover:scale-[1.02]">
                    <FileText className="size-4" /> View Pay Slip
                  </Link>
                )}
                {p.is_estimated && (
                  <Link href={`/salary/payslip?year=${p.payroll_year}&month=${p.payroll_month}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/15 px-3.5 text-xs font-semibold backdrop-blur hover:bg-white/25">
                    <FileText className="size-4" /> View estimate
                  </Link>
                )}
              </div>
            </motion.div>
          )}

          {p && (
            <Surface className="p-4 sm:p-5">
              <Breakdown title="Earnings" icon={<ArrowUpRight className="size-4" />} tone="text-success" lines={p.earnings} total={p.total_earnings} />
              <div className="my-4 h-px bg-white/[0.06]" />
              <Breakdown title="Deductions" icon={<ArrowDownRight className="size-4" />} tone="text-destructive" lines={p.deductions} total={p.total_deductions} />
              {toNumber(p.advance_salary_deduction) > 0 && (
                <div className="mt-3 flex justify-between text-xs">
                  <span className="text-muted-foreground">Advance recovery</span>
                  <span className="text-destructive tabular">-{money(p.advance_salary_deduction, { decimals: true })}</span>
                </div>
              )}
              {!p.is_wage_paid && p.working_days && (
                <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
                  <Mini label="Working" value={Number(p.working_days)} />
                  <Mini label="Payable" value={Number(p.payable_days)} />
                  <Mini label="LOP" value={Number(p.lop_days)} />
                </div>
              )}
              {p.is_wage_paid && (
                <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
                  <Mini label="Duty days" value={p.total_duty_days ?? 0} />
                  <Mini label="Worked" value={p.total_worked_hours_display ?? "—"} />
                  <Mini label="Overtime" value={p.total_overtime_hours_display ?? "—"} />
                </div>
              )}
            </Surface>
          )}
        </div>

        {/* History */}
        <div>
          <Segmented
            className="mb-3 w-full"
            value={tab}
            onChange={setTab}
            options={[
              { value: "payments", label: "Payment History" },
              { value: "advances", label: "Advance Payments" },
            ]}
          />
          {history.isLoading && <Skeleton className="h-32 rounded-2xl" />}
          {history.isError && <ErrorState message={errorMessage(history.error)} onRetry={() => history.refetch()} />}
          {history.data && tab === "payments" && (
            history.data.payment_history.data.length === 0 ? (
              <EmptyState image={<WalletArt />} title="No salary records yet" description="Payslips will appear once processed" />
            ) : (
              <div className="space-y-2">
                {history.data.payment_history.data.map((h, i) => (
                  <FadeIn key={h.id} delay={Math.min(i, 8) * 0.04}>
                    <Surface className="flex items-center gap-3 p-3">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", h.salary_type === "ADVANCE" ? "bg-warning/15 text-warning" : "bg-success/15 text-success")}>
                        {h.salary_type === "ADVANCE" ? <HandCoins className="size-4" /> : <Receipt className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{h.salary_type_display} · {h.month_name.slice(0, 3)} {h.year}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">Paid {h.payment_date}{h.payment_note && ` · ${h.payment_note}`}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[13px] font-semibold tabular">{money(h.payment_amount)}</span>
                        <StatusPill status={h.status_display} className="mt-1" />
                      </span>
                    </Surface>
                  </FadeIn>
                ))}
              </div>
            )
          )}
          {history.data && tab === "advances" && (
            history.data.advance_requests.data.length === 0 ? (
              <EmptyState image={<WalletArt />} title="No advance requests" description="Advance salary requests will show up here" />
            ) : (
              <div className="space-y-2">
                {history.data.advance_requests.data.map((a, i) => (
                  <FadeIn key={a.id} delay={Math.min(i, 8) * 0.04}>
                    <Surface className="flex items-center gap-3 p-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning/15 text-warning"><HandCoins className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{a.purpose}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          Requested {a.requested_date}{a.approved_date && ` · Approved ${a.approved_date}`}{a.remarks && ` · ${a.remarks}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[13px] font-semibold tabular">{money(a.amount)}</span>
                        <StatusPill status={a.status} className="mt-1" />
                      </span>
                    </Surface>
                  </FadeIn>
                ))}
              </div>
            )
          )}
        </div>
      </div>

      <AdvanceSalaryDialog open={advOpen} onOpenChange={setAdvOpen} />
    </div>
  );
}

function Breakdown({ title, icon, tone, lines, total }: { title: string; icon: React.ReactNode; tone: string; lines: { name: string; amount: string }[]; total: string }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className={cn("flex items-center gap-1.5 text-[13px] font-semibold", tone)}>{icon}{title}</p>
        <p className={cn("text-[13px] font-bold tabular", tone)}>{money(total, { decimals: true })}</p>
      </div>
      <div className="space-y-2">
        {lines.length === 0 && <p className="text-xs text-muted-foreground">None</p>}
        {lines.map((l) => (
          <div key={l.name} className="flex justify-between text-xs">
            <span className="text-muted-foreground">{l.name}</span>
            <span className="tabular">{money(l.amount, { decimals: true })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
function Mini({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/[0.04] py-2">
      <p className="text-[10px] text-muted-foreground uppercase">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold">{value}</p>
    </div>
  );
}
