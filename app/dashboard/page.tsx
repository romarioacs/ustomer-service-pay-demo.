import { redirect } from "next/navigation";
import { getBootstrapData } from "@/lib/bootstrap";
import { getCurrentUser, getPermissionCodes } from "@/lib/auth";
import { ControlTowerDemo } from "@/components/control-tower-demo";

export default async function DashboardPage(props: {
  searchParams?: Promise<{ case?: string; view?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const searchParams = await props.searchParams;

  const bootstrap = await getBootstrapData(user.id, user.role.code);
  const initialCaseId = searchParams?.case;
  const initialView = searchParams?.view;

  return (
    <ControlTowerDemo
      initialData={{
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role.code,
          roleLabel: user.role.label,
        },
        permissions: getPermissionCodes(user),
        ...bootstrap,
      }}
      initialCaseId={initialCaseId}
      initialView={
        initialView === "tower" ||
        initialView === "cases" ||
        initialView === "alerts" ||
        initialView === "pending" ||
        initialView === "reports" ||
        initialView === "outbox" ||
        initialView === "portal"
          ? initialView
          : undefined
      }
    />
  );
}
