import { notFound } from "next/navigation";
import { WorkspacePage } from "@/components/workspace";

const allowed = ["new","cases","compare","reports","model","settings"];

export default async function Page({params,searchParams}: {
  params:Promise<{parts?:string[]}>;searchParams:Promise<{demo?:string;ids?:string}>;
}) {
  const { parts = [] } = await params;
  const query = await searchParams;
  if (parts.length === 0) return <WorkspacePage page="overview"/>;
  if (parts.length === 1 && allowed.includes(parts[0])) return <WorkspacePage page={parts[0]} initialDemo={query.demo === "1" ? "axial-01" : query.demo === "2" ? "axial-02" : undefined} ids={query.ids}/>;
  if (parts.length === 2 && parts[0] === "cases" && /^[a-f0-9-]{36}$/.test(parts[1])) return <WorkspacePage page="case" id={parts[1]}/>;
  notFound();
}
