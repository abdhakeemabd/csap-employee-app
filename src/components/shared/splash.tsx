import { SPLASH_LOGO } from "./splash-logo";

/** Full-screen launch splash: purple wordmark with "Powered by codesap" underneath. */
export function Splash() {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-[#1a1523]" role="status" aria-label="Loading CSAPSUITE">
      <div className="flex flex-col items-center gap-2">
        {/* Inlined data URI (not next/image): it is in the HTML, so it shows on the very first paint. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SPLASH_LOGO} alt="CSAPSUITE" width={263} height={80} decoding="sync" className="h-auto w-[216px]" />
        <p className="text-sm text-muted-foreground">Powered by codesap</p>
      </div>
    </div>
  );
}
