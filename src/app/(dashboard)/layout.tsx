import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuth();
  return (
    <AppShell
      profile={session.profile}
      adminPermissions={session.adminPermissions}
    >
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f3f4f6] text-sm text-slate-500">
          Loading workspace...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
