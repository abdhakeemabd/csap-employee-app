import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/shared/logo";
import { BrandBackdrop, LoginShowcase } from "./showcase";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="relative grid min-h-dvh overflow-hidden bg-[#0A0C10] lg:grid-cols-[1.25fr_1fr]">
      <div className="pointer-events-none absolute inset-0 hidden lg:block"><BrandBackdrop rimTop="66%" /></div>
      <LoginShowcase />
      <div className="relative flex flex-col justify-center overflow-hidden px-5 py-10 sm:px-12">
        {/* phones/tablets get the brand arc behind the form */}
        <div className="lg:hidden"><BrandBackdrop rimTop="30%" /></div>
        <div className="relative z-10 mx-auto w-full max-w-[420px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo />
          </div>
          <div className="rounded-[2rem] border border-white/[0.08] bg-[#100d18]/85 p-7 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-9 lg:p-10">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-8 text-center text-xs text-white/35">© {new Date().getFullYear()} CSAPSUITE · CodeSap</p>
        </div>
      </div>
    </div>
  );
}
