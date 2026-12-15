"use client";

import { useState } from "react";
import { Bell, Briefcase, ClipboardList, FileText, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useNotifications } from "@/lib/api/hooks";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/api/client";
import { InstallAppItem } from "@/components/layout/pwa-banners";
import { Surface } from "@/components/shared/page";
import { PasswordRow, SessionsRow } from "./security-view";
import { CardHead, ROW_BTN, SettingGroup, SettingLink, SettingRow } from "./ui";

/** Profile › Settings: account, security, notifications and legal rows. */
export function SettingsTab() {
  const { session } = useAuth();
  const notif = useNotifications();
  const unread = notif.data?.pages[0]?.unread_count ?? 0;
  const username = session?.session_data.username;

  return (
    <Surface className="p-7">
      <CardHead title="Settings" subtitle="Account, security, notifications and privacy" />
      <div className="space-y-2.5">
        <SettingGroup title="Account">
          {username && <SettingRow icon={UserRound} tone="violet" title="Username" subtitle={username} />}
          <PasswordRow />
          {session?.can_switch_account && <ManagerSwitchRow />}
          <SettingLink href="/requests" icon={ClipboardList} tone="blue" title="My requests" subtitle="Attendance, remote and advance requests" />
          <InstallAppItem className="tile min-h-[76px] gap-3.5 rounded-2xl px-4 py-3 hover:bg-white/[0.055]" />
        </SettingGroup>

        <SettingGroup title="Security">
          <SessionsRow />
        </SettingGroup>

        <SettingGroup title="Notifications">
          <SettingLink
            href="/notifications"
            icon={Bell}
            tone="teal"
            title="Notifications"
            subtitle="Check-in reminders, approvals and updates"
            badge={unread ? <span className="rounded-full bg-pink-400 px-2 py-0.5 text-[11px] leading-[14px] font-semibold text-white">{unread} new</span> : undefined}
          />
        </SettingGroup>

        <SettingGroup title="Legal">
          <SettingLink href="/privacy" icon={FileText} title="Privacy policy" subtitle="How CSAP handles your personal data" />
        </SettingGroup>
      </div>
    </Surface>
  );
}

/** Shown to employees who are also branch managers. */
function ManagerSwitchRow() {
  const { switchRole, managedBranches } = useAuth();
  const [busy, setBusy] = useState(false);
  const home = managedBranches.find((b) => b.is_home_branch) ?? managedBranches[0];
  return (
    <SettingRow
      icon={Briefcase}
      tone="pink"
      title="Manager view"
      subtitle={managedBranches.length > 1 ? `Approvals and team for ${managedBranches.length} branches` : `Approvals and team for ${home?.name ?? "your branch"}`}
      action={
        <button
          type="button"
          className={ROW_BTN}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await switchRole("BRANCH", home?.switchId ?? undefined);
              toast.success(`Managing ${home?.name ?? "your branch"}.`);
            } catch (e) {
              toast.error(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy && <Loader2 className="animate-spin" />} Switch
        </button>
      }
    />
  );
}
