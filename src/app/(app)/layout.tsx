import type { ReactNode } from "react";
import { FamilyProvider } from "@/components/FamilyContext";
import { AppShell } from "@/components/AppShell";

export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <FamilyProvider>
      <AppShell>{children}</AppShell>
    </FamilyProvider>
  );
}
