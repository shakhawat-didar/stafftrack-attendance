import Image from "next/image";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="flex flex-1 items-center justify-center bg-[#f3f4f6] p-4 sm:p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <Image
            src="/logo.webp"
            alt="StaffTrack logo"
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 rounded-lg object-contain"
          />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0f2942]">
              StaffTrack
            </h1>
            <p className="text-xs text-slate-500">
              Attendance &amp; Leave Management System
            </p>
          </div>
        </div>

        <h2 className="mt-6 text-base font-semibold text-slate-900">
          Sign in to your account
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Enter your credentials to access the attendance workspace.
        </p>

        <LoginForm supabaseConfigured={configured} />
      </div>
    </main>
  );
}
