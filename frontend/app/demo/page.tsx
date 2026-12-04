import type { Metadata } from "next";
import { PublicDemo } from "@/components/public";
import fixtures from "@/public/demo/fixtures.json";

export const metadata: Metadata = {
  title: "Interactive CT demo",
  description: "Explore labeled synthetic CT cases, illustrative overlays and example research summaries.",
};

export default async function DemoPage({searchParams}: {
  searchParams: Promise<{case?: string | string[]}>;
}) {
  const selected = (await searchParams).case;
  const fixture = fixtures.find(item => item.id === selected) ?? fixtures[0];
  const workspaceConfigured = !process.env.VERCEL || !!process.env.NEUROTRACE_API_URL?.trim();
  return <PublicDemo key={fixture.id} fixtureId={fixture.id} workspaceConfigured={workspaceConfigured}/>;
}
