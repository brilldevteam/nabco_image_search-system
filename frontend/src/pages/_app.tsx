import "material-symbols/outlined.css";
import "../styles/globals.css";
import type { AppProps } from "next/app";
import Head from "next/head";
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
      <Head>
        <title>NABCO Image Search</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0b0e10" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </Head>
      <AccountGate>
        {showNavigation && <Navigation />}
        <div id="main-content" tabIndex={-1} style={{ outline: "none" }}>
          <Component {...pageProps} />
        </div>
      </AccountGate>
    </AuthProvider>
  );
}
