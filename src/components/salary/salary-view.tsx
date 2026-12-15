"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { FileText, HandCoins, Info, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { useFeatures, useFinancialHistory, usePayslip } from "@/lib/api/hooks";
import type { Payslip, PayslipLine } from "@/lib/api/types";
import { EmptyState, ErrorState, PageHeader, Pill, SectionTitle, StatusPill, Surface } from "@/components/shared/page";
import { AdvanceSalaryDialog } from "@/components/requests/dialogs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FadeIn } from "@/components/motion";
import { errorMessage } from "@/lib/api/client";
import { downloadPayslipPdf } from "@/lib/api/download";
import { fmtDate, money, toDate, toNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { WalletArt } from "./wallet-art";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Composition bar / legend colours, in earnings order (Basic, HRA, Special allowance, Conveyance, …). */
const SEG = ["bg-violet-400", "bg-teal-300", "bg-pink-300", "bg-blue-300", "bg-amber-300", "bg-violet-200", "bg-teal-500", "bg-pink-400"];

type MonthRow = { key: string; year: number; month: number; amount: number | null; paidOn: string | null };

export function SalaryView() {
  const features = useFeatures();
  const [period, setPeriod] = useState<string>(""); // "" = latest
  const [advOpen, setAdvOpen] = useState(false);
  const [y, m] = period ? period.split("-").map(Number) : [undefined, undefined];
  const slip = usePayslip(y, m);
  const history = useFinancialHistory();
  const p = slip.data?.data;
  const currentKey = period || (p ? `${p.payroll_year}-${p.payroll_month}` : "");

  /** Months = processed payslips (available_months) ∪ salary payments, newest first. */
  const rows = useMemo<MonthRow[]>(() => {
    const map = new Map<string, MonthRow>();
    const ensure = (year: number, month: number) => {
      const key = `${year}-${month}`;
      if (!map.has(key)) map.set(key, { key, year, month, amount: null, paidOn: null });
      return map.get(key)!;
    };
    slip.data?.available_months.forEach((a) => ensure(a.year, a.month));
    history.data?.payment_history.data
      .filter((h) => h.salary_type !== "ADVANCE" && h.status !== "CANCELLED")
      .forEach((h) => {
        const r = ensure(h.year, h.month);
        r.amount = (r.amount ?? 0) + toNumber(h.payment_amount);
        if (!r.paidOn || (toDate(h.payment_date)?.getTime() ?? 0) > (toDate(r.paidOn)?.getTime() ?? 0)) r.paidOn = h.payment_date;
      });
    if (p && !map.has(`${p.payroll_year}-${p.payroll_month}`)) ensure(p.payroll_year, p.payroll_month);
    return [...map.values()].sort((a, b) => b.year - a.year || b.month - a.month);
  }, [slip.data?.available_months, history.data, p]);

  const chart = useMemo(() => rows.filter((r) => r.amount !== null).slice(0, 6).reverse(), [rows]);
  const chartTotal = chart.reduce((s, r) => s + (r.amount ?? 0), 0);
  const chartMax = Math.max(1, ...chart.map((r) => r.amount ?? 0));
  const selectedRow = rows.find((r) => r.key === currentKey);
  const advances = history.data?.advance_requests.data ?? [];

  return (
    <div>
      <PageHeader title="Salary" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {/* Left: 6-month net pay + month list */}
        <div className="min-w-0 space-y-5">
          <Surface tint="teal" className="p-7">
            <p className="text-sm leading-[18px] text-white/55">Net pay, last {chart.length > 0 && chart.length < 6 ? chart.length : 6} months</p>
            {history.isLoading ? (
              <Skeleton className="mt-1 h-[46px] w-44 rounded-xl" />
            ) : (
              <p className="mt-1 text-[38px] leading-[46px] font-semibold tracking-[-0.02em] text-teal-300 tabular">{chart.length ? money(chartTotal) : "—"}</p>
            )}
            <div className="mt-4 grid grid-cols-6 gap-2">
              {(chart.length ? chart : Array.from({ length: 6 }, () => null)).map((r, i, arr) => {
                const last = i === arr.length - 1 && r !== null;
                const h = r ? Math.max(12, ((r.amount ?? 0) / chartMax) * 100) : 18;
                return (
                  <div key={r?.key ?? i} className="flex flex-col items-center">
                    <div className="flex h-[90px] w-full items-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${h}%` }}
                        transition={{ duration: 0.6, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        title={r ? `${MONTHS[r.month - 1]} ${r.year}: ${money(r.amount)}` : undefined}
                        className={cn(
                          "w-full rounded-[10px]",
                          last
                            ? "bg-gradient-to-b from-teal-300 to-teal-500 shadow-[0_8px_24px_-6px_rgb(94_234_212/0.55)]"
                            : r
                              ? "border border-teal-300/10 bg-teal-300/20"
                              : "bg-white/[0.04]",
                        )}
                      />
                    </div>
                    <span className={cn("mt-1.5 text-[11px] leading-[14px]", last ? "text-white/70" : "text-white/40")}>
                      {r ? MONTHS[r.month - 1].slice(0, 3) : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </Surface>

          <Surface className="p-2.5">
            {(history.isLoading || slip.isLoading) && rows.length === 0 && (
              <div className="space-y-1">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[63px] rounded-2xl" />)}</div>
            )}
            {history.isError && <ErrorState message={errorMessage(history.error)} onRetry={() => history.refetch()} />}
            {!history.isLoading && !slip.isLoading && rows.length === 0 && (
              <EmptyState image={<WalletArt />} title="No salary records yet" description="Payslips will appear once processed" />
            )}
            {rows.length > 0 && (
              <div className="no-scrollbar max-h-[540px] space-y-0.5 overflow-y-auto">
                {rows.map((r, i) => {
                  const active = r.key === currentKey;
                  return (
                    <FadeIn key={r.key} delay={Math.min(i, 8) * 0.03}>
                      <button
                        type="button"
                        onClick={() => setPeriod(r.key)}
                        aria-pressed={active}
                        className={cn(
                          "flex h-[63px] w-full items-center justify-between gap-3 rounded-2xl border px-4 text-left transition-colors",
                          active ? "border-violet-300/15 bg-violet-400/[0.14]" : "border-transparent hover:bg-white/[0.04]",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm leading-[18px] font-medium">{MONTHS[r.month - 1]} {r.year}</span>
                          <span className="mt-0.5 block truncate text-xs leading-[15px] text-white/40">
                            {r.paidOn ? `Paid ${fmtDate(r.paidOn)}` : "Not paid yet"}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm leading-[18px] font-semibold tabular">
                          {r.amount !== null ? money(r.amount) : active && p ? money(p.total_net_pay) : "—"}
                        </span>
                      </button>
                    </FadeIn>
                  );
                })}
              </div>
            )}
          </Surface>
        </div>

        {/* Right: selected month */}
        <div className="min-w-0 space-y-5">
          {slip.isLoading && <Skeleton className="h-[535px] rounded-[28px]" />}
          {slip.isError && !p && (
            <Surface className="p-8 text-center">
              <p className="text-[15px] font-semibold">Payroll not generated yet</p>
              <p className="mt-1 text-[13px] text-white/55">{errorMessage(slip.error)}</p>
            </Surface>
          )}
          {p && <PayCard key={currentKey} p={p} paidOn={selectedRow?.paidOn ?? null} />}

          {(features.advance_salary_request || advances.length > 0) && (
            <Surface className="p-7">
              <SectionTitle
                title="Advance salary"
                action={
                  features.advance_salary_request && (
                    <Button variant="pill" className="h-9 gap-1.5 px-4 text-[13px]" onClick={() => setAdvOpen(true)}>
                      <Plus className="size-3.5" /> Request advance
                    </Button>
                  )
                }
              />
              {advances.length === 0 ? (
                <p className="text-[13px] text-white/55">No advance requests yet.</p>
              ) : (
                <div className="space-y-2">
                  {advances.map((a) => (
                    <div key={a.id} className="tile flex items-center gap-3 px-4 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-300/15 text-amber-300"><HandCoins className="size-4" strokeWidth={1.75} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm leading-[18px] font-medium">{a.purpose}</span>
                        <span className="block truncate text-xs leading-[15px] text-white/40">
                          Requested {a.requested_date}{a.approved_date && ` · Approved ${a.approved_date}`}{a.remarks && ` · ${a.remarks}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-sm font-semibold tabular">{money(a.amount)}</span>
                        <StatusPill status={a.status} />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Surface>
          )}
        </div>
      </div>

      <AdvanceSalaryDialog open={advOpen} onOpenChange={setAdvOpen} />
    </div>
  );
}

function PayCard({ p, paidOn }: { p: Payslip; paidOn: string | null }) {
  const [busy, setBusy] = useState(false);
  const sym = p.currency_symbol || "₹";
  const fmt = (v: unknown) => money(v, { symbol: sym });
  const advance = toNumber(p.advance_salary_deduction);
  const advanceListed = p.deductions.some((d) => /advance/i.test(d.name));
  const deductions: PayslipLine[] =
    advance > 0 && !advanceListed ? [...p.deductions, { name: "Advance recovery", amount: p.advance_salary_deduction, category: "DEDUCTION", is_manual: false }] : p.deductions;
  const totalDeductions = toNumber(p.total_deductions) + (advance > 0 && !advanceListed ? advance : 0);
  const parts = p.earnings.map((e, i) => ({ ...e, n: toNumber(e.amount), color: SEG[i % SEG.length] })).filter((e) => e.n > 0);
  const partsTotal = parts.reduce((s, e) => s + e.n, 0);

  const meta: string[] = [];
  meta.push(paidOn ? `Credited ${fmtDate(paidOn)}${p.payment_mode ? ` via ${p.payment_mode}` : ""}` : `Pay period ${p.pay_period}`);
  if (!p.is_wage_paid && p.payable_days !== undefined) {
    meta.push(`${Number(p.payable_days)} paid days`);
    if (toNumber(p.lop_days) > 0) meta.push(`${Number(p.lop_days)} LOP days`);
  }
  if (p.is_wage_paid) {
    meta.push(`${p.total_duty_days ?? 0} duty days`);
    if (p.total_worked_hours_display) meta.push(`${p.total_worked_hours_display} worked`);
    if (p.total_overtime_hours_display) meta.push(`${p.total_overtime_hours_display} overtime`);
  }

  const download = async () => {
    setBusy(true);
    try {
      await downloadPayslipPdf(p.payroll_year, p.payroll_month);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Surface className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm leading-[18px] text-white/55">
              {p.month_name} {p.payroll_year} · Net pay
              {p.is_estimated && <Pill tone="warning">Estimated</Pill>}
            </p>
            <p className="mt-1.5 text-[40px] leading-[60px] font-semibold tracking-[-0.03em] tabular sm:text-[48px]">{fmt(p.total_net_pay)}</p>
            <p className="text-[13px] leading-[17px] text-white/55">{meta.join(" · ")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/salary/payslip?year=${p.payroll_year}&month=${p.payroll_month}`}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.035] px-5 text-sm font-medium transition-colors hover:bg-white/[0.07]"
            >
              <FileText className="size-4" strokeWidth={1.75} /> {p.is_estimated ? "View estimate" : "View payslip"}
            </Link>
            {!p.is_estimated && (
              <Button variant="white" size="xl" className="px-6" disabled={busy} onClick={download}>
                {busy && <Loader2 className="animate-spin" />} Download PDF
              </Button>
            )}
          </div>
        </div>

        {p.is_estimated && (
          <p className="mt-4 flex gap-2 rounded-2xl border border-amber-300/15 bg-amber-300/[0.06] p-3 text-xs leading-[17px] text-amber-100/80">
            <Info className="mt-px size-3.5 shrink-0 text-amber-300" />
            This is an estimated amount based on current attendance and payroll data. It may change after final payroll processing.
          </p>
        )}

        {parts.length > 0 && (
          <div className="mt-7">
            <div className="flex h-3.5 gap-[3px]">
              {parts.map((e, i) => (
                <motion.div
                  key={e.name}
                  title={`${e.name}: ${fmt(e.amount)}`}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.5, delay: i * 0.06 }}
                  style={{ flexGrow: e.n / partsTotal, flexBasis: 0, transformOrigin: "left" }}
                  className={cn("min-w-1.5 rounded-full", e.color)}
                />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {parts.map((e) => (
                <span key={e.name} className="flex items-center gap-[7px] text-[13px] leading-[17px] text-white/70">
                  <span className={cn("size-2.5 rounded-[3px]", e.color)} />
                  {e.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-7 grid gap-4 md:grid-cols-2">
          <Breakdown title="Earnings" lines={p.earnings} fmt={fmt} totalLabel="Gross" total={fmt(p.total_earnings)} />
          <Breakdown
            title="Deductions"
            lines={deductions}
            fmt={fmt}
            totalLabel="Total"
            total={`−${fmt(totalDeductions)}`}
            totalClass="text-pink-300"
            pinTotal
          />
        </div>
      </Surface>
    </motion.div>
  );
}

function Breakdown({
  title, lines, fmt, total, totalLabel, totalClass, pinTotal,
}: { title: string; lines: PayslipLine[]; fmt: (v: unknown) => string; total: string; totalLabel: string; totalClass?: string; pinTotal?: boolean }) {
  return (
    <div className="tile flex flex-col p-5">
      <p className="h-[25px] text-[13px] leading-[17px] text-white/55">{title}</p>
      <div className="space-y-0.5">
        {lines.length === 0 && <p className="py-2 text-sm text-white/40">None</p>}
        {lines.map((l) => (
          <div key={l.name} className="flex h-9 items-center justify-between gap-3 text-sm leading-[18px]">
            <span className="truncate text-white/70">{l.name}</span>
            <span className="shrink-0 tabular">{fmt(l.amount)}</span>
          </div>
        ))}
      </div>
      <div className={cn("min-h-1.5", pinTotal && "flex-1")} />
      <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
        <span className="text-[15px] leading-[19px] font-semibold">{totalLabel}</span>
        <span className={cn("text-[15px] leading-[19px] font-semibold tabular", totalClass)}>{total}</span>
      </div>
    </div>
  );
}
