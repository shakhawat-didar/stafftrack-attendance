import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UserManagementClient } from "@/components/users/UserManagementClient";
import type { UserProfile } from "@/types";

async function UsersLoader() {
  const session = await requireRole(["super_admin"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  return (
    <UserManagementClient
      users={(data ?? []) as UserProfile[]}
      currentUserId={session.userId}
    />
  );
}

export default function UsersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading user management...
        </div>
      }
    >
      <UsersLoader />
    </Suspense>
  );
}
