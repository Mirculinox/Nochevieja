import PlayerDashboard from "@/components/PlayerDashboard";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <PlayerDashboard code={decodeURIComponent(code)} />;
}
