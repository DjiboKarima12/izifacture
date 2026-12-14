import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignUpPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const searchParams = await searchParamsPromise;
  return <AuthForm mode="signup" next={safeNextPath(searchParams.next)} />;
}
