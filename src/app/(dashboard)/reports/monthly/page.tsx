import { redirect } from "next/navigation";

export default async function MonthlyReportsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ type: "monthly" });
  if (params.year) query.set("year", params.year);
  if (params.month) query.set("month", params.month);
  redirect(`/reports?${query.toString()}`);
}
