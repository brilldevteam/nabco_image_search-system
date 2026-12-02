import Image from "next/image";
import { useRouter } from "next/router";
import { FormEvent, useEffect, useState } from "react";

import { useAuth } from "@/lib/auth";
import styles from "@/styles/Login.module.css";


export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      void router.replace("/dashboard");
    }
  }, [authLoading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/backend-api/api/v1/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { detail?: string }
          | null;
        throw new Error(payload?.detail || "Unable to sign in");
      }

      await refreshUser();
      const nextPath =
        typeof router.query.next === "string" &&
        router.query.next.startsWith("/")
          ? router.query.next
          : "/dashboard";
      await router.replace(nextPath);
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Unable to sign in",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.ambientGlow} aria-hidden="true" />
      <section className={styles.brandPanel}>
        <Image
          src="/nabco.png"
          alt="NABCO Furniture Centre"
          width={180}
          height={58}
          priority
        />
        <div>
          <span className={styles.eyebrow}>
            <i />
            Secure employee workspace
          </span>
          <h1>
            <span className={styles.headingLine}>Visual intelligence,</span>
            <em className={styles.headingLine}>built into inventory.</em>
          </h1>
          <p>
            Search the NABCO catalog, manage warehouse stock, receive purchase
            orders, and review operational reporting from one protected system.
          </p>
        </div>

        <div className={styles.featureList}>
          <span>
            <span className="material-symbols-outlined">image_search</span>
            Visual product matching
          </span>
          <span>
            <span className="material-symbols-outlined">inventory_2</span>
            Controlled stock operations
          </span>
          <span>
            <span className="material-symbols-outlined">admin_panel_settings</span>
            Role-based access
          </span>
        </div>
      </section>

      <section className={styles.loginPanel}>
        <div className={styles.loginCard}>
          <div className={styles.cardIcon}>
            <span className="material-symbols-outlined">shield_person</span>
          </div>
          <span className={styles.cardKicker}>NABCO Inventory</span>
          <h2>Welcome back</h2>
          <p className={styles.cardDescription}>
            Sign in with your employee account to continue.
          </p>

          <form onSubmit={handleSubmit} className={styles.form}>
            <label>
              <span>Email address</span>
              <div className={styles.inputShell}>
                <span className="material-symbols-outlined">mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@nabco.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label>
              <span>Password</span>
              <div className={styles.inputShell}>
                <span className="material-symbols-outlined">lock</span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className={styles.passwordToggle}
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <span className="material-symbols-outlined">
                    {showPassword ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </div>
            </label>

            {error && (
              <div className={styles.error} role="alert">
                <span className="material-symbols-outlined">error</span>
                {error}
              </div>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className={`${styles.spinner} material-symbols-outlined`}>
                    progress_activity
                  </span>
                  Signing in
                </>
              ) : (
                <>
                  Sign in securely
                  <span className="material-symbols-outlined">arrow_forward</span>
                </>
              )}
            </button>
          </form>

          <div className={styles.securityNote}>
            <span className="material-symbols-outlined">encrypted</span>
            Your session is protected and automatically expires.
          </div>
        </div>
      </section>
    </main>
  );
}
