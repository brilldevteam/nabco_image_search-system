import "material-symbols/outlined.css";
import "../styles/globals.css";
import type { AppProps } from "next/app";
import { useRouter } from "next/router";
import Navigation from "@/components/Navigation";
import { AuthProvider } from "@/lib/auth";
import { useAuth } from "@/lib/auth";
import { useEffect, type ReactNode } from "react";

function AccountGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user?.must_change_password && router.pathname !== "/change-password") {
      void router.replace("/change-password");
    }
  }, [loading, router, user]);

  if (!loading && user?.must_change_password && router.pathname !== "/change-password") {
    return null;
  }
  return <>{children}</>;
}

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();
  const showNavigation = router.pathname !== "/login";

  return (
    <AuthProvider>
      <AccountGate>
        {showNavigation && <Navigation />}
        <Component {...pageProps} />
      </AccountGate>
    </AuthProvider>
  );
}
