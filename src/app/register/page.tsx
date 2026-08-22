import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create account · ECO Bus" };

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="card mx-auto h-80 w-full max-w-md animate-pulse" />}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
