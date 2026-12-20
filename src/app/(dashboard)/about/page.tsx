import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AboutGuideClient } from "@/components/about/AboutGuideClient";

async function AboutLoader() {
  await requireAuth();
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "developer_avatar_url")
    .maybeSingle();

  const devUrl = typeof data?.value === "string" ? data.value : null;
  return <AboutGuideClient developerAvatarUrl={devUrl} />;
}

export default function AboutPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading guide...
        </div>
      }
    >
      <AboutLoader />
    </Suspense>
  );
}
