import Head from "next/head";
import { FormEvent, useState } from "react";
import Page from "@/components/Page";
import { useAuth } from "@/lib/auth";
import styles from "@/styles/Account.module.css";

const RULES = [
  "At least 12 characters",
  "Both new password fields must match",
  "Unique to this account, not reused elsewhere",
];

export default function ChangePassword() {
  const { user, refreshUser } = useAuth();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const forced = Boolean(user?.must_change_password);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current") || "");
    const password = String(form.get("password") || "");
    const confirmation = String(form.get("confirmation") || "");
    if (password !== confirmation) {
      setError("The new passwords do not match. Enter the same password in both fields.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/backend-api/api/v1/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: current, new_password: password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Password could not be changed");
      await refreshUser();
      window.location.assign("/admin");
    } catch (reason) {
      setError((reason as Error).message);
      setSaving(false);
    }
  }

  return (
    <>
      <Head>
        <title>Change password | NABCO</title>
      </Head>
      <Page
        narrow
        eyebrow="Account security"
        title={forced ? "Create your private password" : "Change your password"}
        description={
          forced
            ? "Your administrator issued a temporary password. Replace it before continuing."
            : "Choose a strong password that only you know."
        }
      >
        <div className={styles.layout}>
          <form className={`ui-card ui-card-pad ${styles.form}`} onSubmit={submit}>
            {error && (
              <div className="ui-alert ui-alert-danger" role="alert">
                <span className="material-symbols-outlined" aria-hidden="true">error</span>
                <span>{error}</span>
              </div>
            )}

            <div className="ui-field">
              <label className="ui-label" htmlFor="pw-current">
                {forced ? "Temporary password" : "Current password"}
              </label>
              <input id="pw-current" name="current" type="password" className="ui-input" minLength={8} autoComplete="current-password" required />
            </div>

            <div className="ui-field">
              <label className="ui-label" htmlFor="pw-new">New password</label>
              <input id="pw-new" name="password" type="password" className="ui-input" minLength={12} autoComplete="new-password" aria-describedby="pw-rules" required />
            </div>

            <div className="ui-field">
              <label className="ui-label" htmlFor="pw-confirm">Confirm new password</label>
              <input id="pw-confirm" name="confirmation" type="password" className="ui-input" minLength={12} autoComplete="new-password" required />
            </div>

            <div className={styles.submitRow}>
              <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
                {saving ? "Updating password" : "Update password"}
              </button>
            </div>
          </form>

          <aside className={`ui-card ui-card-pad ${styles.rules}`} id="pw-rules" aria-label="Password rules">
            <h2 className="ui-section-title">Password rules</h2>
            <ul>
              {RULES.map((rule) => (
                <li key={rule}>
                  <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
                  {rule}
                </li>
              ))}
            </ul>
            <p className="ui-hint">After saving you will be signed in with the new password.</p>
          </aside>
        </div>
      </Page>
    </>
  );
}
