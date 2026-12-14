import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const searchParams = await searchParamsPromise;
  return <AuthForm mode="signin" next={safeNextPath(searchParams.next)} />;
}
