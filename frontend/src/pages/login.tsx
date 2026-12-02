import Head from "next/head";
import Image from "next/image";
import { useRouter } from "next/router";
import { FormEvent, useEffect, useState } from "react";

import { useAuth } from "@/lib/auth";
import styles from "@/styles/Login.module.css";

const FEATURES = [
  ["image_search", "Visual product matching", "Find catalog items from a photo."],
  ["inventory_2", "Controlled stock operations", "Receive, issue and transfer with a full trail."],
  ["admin_panel_settings", "Role-based access", "Each employee sees only what their role allows."],
];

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
    <>
      <Head>
        <title>Sign in | NABCO</title>
      </Head>
      <main className={styles.page}>
        <section className={styles.brandPanel}>
          <Image
            src="/nabco.png"
            alt="NABCO Furniture Centre"
            width={160}
            height={52}
            priority
            className={styles.logo}
          />
          <div className={styles.pitch}>
            <p className={styles.eyebrow}>Employee workspace</p>
            <p className={styles.headline}>
              Search the catalog and run the warehouse from one place.
            </p>
            <ul className={styles.features}>
              {FEATURES.map(([icon, title, text]) => (
                <li key={title}>
                  <span className={`material-symbols-outlined ${styles.featureIcon}`} aria-hidden="true">
                    {icon}
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className={styles.legal}>NABCO Furniture Centre internal system</p>
        </section>

        <section className={styles.formPanel}>
          <div className={styles.formWrap}>
            <h1 className={styles.title}>Sign in</h1>
            <p className={styles.lead}>Use your employee account to continue.</p>

            <form onSubmit={handleSubmit} className={styles.form}>
              {error && (
                <div className="ui-alert ui-alert-danger" role="alert" id="login-error">
                  <span className="material-symbols-outlined" aria-hidden="true">error</span>
                  <span>{error}</span>
                </div>
              )}

              <div className="ui-field">
                <label className="ui-label" htmlFor="login-email">Email address</label>
                <div className="ui-input-wrap">
                  <span className="material-symbols-outlined" aria-hidden="true">mail</span>
                  <input
                    id="login-email"
                    className="ui-input"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@nabco.com"
                    autoComplete="username"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "login-error" : undefined}
                    required
                  />
                </div>
              </div>

              <div className="ui-field">
                <label className="ui-label" htmlFor="login-password">Password</label>
                <div className="ui-input-wrap">
                  <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                  <input
                    id="login-password"
                    className={`ui-input ${styles.passwordInput}`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "login-error" : undefined}
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className={styles.toggle}
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {showPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className={`ui-btn ui-btn-primary ${styles.submit}`}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <span className={`material-symbols-outlined ${styles.spinner}`} aria-hidden="true">
                      progress_activity
                    </span>
                    Signing in
                  </>
                ) : (
                  "Sign in"
                )}
              </button>
            </form>

            <p className={styles.note}>
              <span className="material-symbols-outlined" aria-hidden="true">lock_clock</span>
              Sessions expire automatically. Contact an administrator if you can&apos;t sign in.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
