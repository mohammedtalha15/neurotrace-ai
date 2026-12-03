import type { Metadata } from "next";
import { WorkspaceFrame } from "@/components/workspace";
export const metadata: Metadata = {title:"Research workspace"};
export default function Layout({children}: Readonly<{children:React.ReactNode}>) {
  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}
