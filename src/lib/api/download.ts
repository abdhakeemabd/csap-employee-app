import Cookies from "js-cookie";
import { API_BASE, ApiError, TOKEN_COOKIE } from "./client";

/** Downloads the backend-rendered payslip PDF (needs the auth header, so no plain <a href>). */
export async function downloadPayslipPdf(year: number, month: number) {
  const token = Cookies.get(TOKEN_COOKIE);
  const res = await fetch(`${API_BASE}/payroll/employee-payslips/?year=${year}&month=${month}&d=1`, {
    headers: token ? { Authorization: `Token ${token}` } : {},
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.includes("pdf")) {
    let msg = "The PDF isn't available for this month.";
    try {
      const j = await res.json();
      msg = j.reason ?? j.message ?? msg;
    } catch {}
    throw new ApiError(msg, res.status);
  }
  const blob = await res.blob();
  const name = res.headers.get("content-disposition")?.match(/filename="?([^"]+)"?/)?.[1] ?? `Payslip_${year}_${month}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
