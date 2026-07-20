import type { Metadata } from "next";
import { DemoApp } from "@/components/demo-app";

export const metadata: Metadata = { title: "Local demo" };

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return <DemoApp initialRole={role === "admin" ? "admin" : "employee"} />;
}
