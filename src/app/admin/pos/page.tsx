import PosWorkspaceClient from "@/components/pos/PosWorkspaceClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AdminPosPage() {
  return <PosWorkspaceClient />;
}
