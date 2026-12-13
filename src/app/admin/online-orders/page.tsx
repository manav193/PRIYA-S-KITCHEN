import OnlineOrdersClient from "@/components/admin/OnlineOrdersClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AdminOnlineOrdersPage() {
  return <OnlineOrdersClient />;
}
