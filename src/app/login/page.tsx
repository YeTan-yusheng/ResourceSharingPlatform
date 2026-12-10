import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="py-4">
      <Suspense
        fallback={
          <div className="text-center text-sm text-[var(--muted-foreground)]">
            正在加载登录页面...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
