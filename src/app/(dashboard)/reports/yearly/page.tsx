import { redirect } from "next/navigation";

export default async function YearlyReportsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ type: "yearly" });
  if (params.year) query.set("year", params.year);
  redirect(`/reports?${query.toString()}`);
}
