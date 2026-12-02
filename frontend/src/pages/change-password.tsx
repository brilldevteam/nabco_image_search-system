import { FormEvent, useState } from "react";
import { useAuth } from "@/lib/auth";
import styles from "@/styles/Account.module.css";

export default function ChangePassword() {
  const { user, refreshUser } = useAuth();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const form = new FormData(event.currentTarget);
    const current = String(form.get("current") || "");
    const password = String(form.get("password") || "");
    const confirmation = String(form.get("confirmation") || "");
    if (password !== confirmation) { setError("The new passwords do not match."); return; }
    setSaving(true);
    try {
      const response = await fetch("/backend-api/api/v1/auth/change-password", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: current, new_password: password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Password could not be changed");
      await refreshUser(); window.location.assign("/admin");
    } catch (reason) { setError((reason as Error).message); setSaving(false); }
  }

  return <main className={styles.page}><section className={styles.card}>
    <span className={`material-symbols-outlined ${styles.icon}`}>encrypted</span>
    <span className={styles.kicker}>Account security</span>
    <h1>{user?.must_change_password ? "Create your private password" : "Change your password"}</h1>
    <p>{user?.must_change_password ? "Your administrator issued a temporary password. Replace it before continuing." : "Use a unique password with at least 12 characters."}</p>
    <form onSubmit={submit}>{error && <div className={styles.error}>{error}</div>}<label>Current password<input name="current" type="password" minLength={8} autoComplete="current-password" required /></label><label>New password<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label><label>Confirm new password<input name="confirmation" type="password" minLength={12} autoComplete="new-password" required /></label><button disabled={saving}>{saving ? "Securing account…" : "Update password"}<span className="material-symbols-outlined">arrow_forward</span></button></form>
  </section></main>;
}
