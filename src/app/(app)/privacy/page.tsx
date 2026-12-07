import type { Metadata } from "next";
import { Cookie, Database, KeyRound, ServerCog } from "lucide-react";
import { PageHeader } from "@/components/shared/page";

export const metadata: Metadata = { title: "Privacy Policy" };

const SECTIONS = [
  {
    icon: Database,
    title: "What this portal shows",
    body: "Your profile, attendance, leave, salary and request records are read live from your company's CSAP ERP account. The portal does not keep its own copy of them.",
  },
  {
    icon: KeyRound,
    title: "How you stay signed in",
    body: "When you sign in, CSAP ERP issues a session token. The portal keeps it in a browser cookie and sends it with each request. Logging out, or 24 hours without activity, ends the session.",
  },
  {
    icon: Cookie,
    title: "Stored in your browser",
    body: "Only the session token and basic session details (your name, branch and enabled features) are stored in this browser. They are removed when you log out.",
  },
  {
    icon: ServerCog,
    title: "Who manages your data",
    body: "Your employer administers your records in CSAP ERP. For corrections or questions about your personal data, contact your HR or branch admin.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader back title="Privacy Policy" subtitle="How we handle your data" />
      <div className="space-y-3">
        {SECTIONS.map((s) => (
          <section key={s.title} className="flex gap-3 rounded-2xl border border-white/[0.06] bg-card p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-violet-300"><s.icon className="size-4" /></span>
            <div>
              <h2 className="text-sm font-semibold">{s.title}</h2>
              <p className="mt-1 text-xs leading-relaxed sm:text-[13px] text-muted-foreground">{s.body}</p>
            </div>
          </section>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">By using CSAPSUITE you agree to your company&apos;s CSAP ERP terms and privacy practices.</p>
    </div>
  );
}
