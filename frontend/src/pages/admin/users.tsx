import { FormEvent, useEffect, useState } from "react";
import { useAuth, type AuthUser } from "@/lib/auth";
import { adminApi, type AuditEntry, type SystemRole } from "@/lib/adminApi";
import styles from "@/styles/Admin.module.css";

export default function UserManagement() {
  const { user: signedInUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<SystemRole[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [userData, roleData, auditData] = await Promise.all([
        adminApi.users(), adminApi.roles(), adminApi.audit(20),
      ]);
      setUsers(userData.users); setRoles(roleData.roles); setAudit(auditData.logs);
    } catch (reason) { setError((reason as Error).message); }
  };
  useEffect(() => { void load(); }, []);

  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key); setError(""); setMessage("");
    try { await action(); setMessage(success); await load(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(""); }
  };

  const changeRole = (employee: AuthUser, code: string) => {
    void run(employee.id, () => adminApi.updateRoles(employee.id, [code]), "Role updated.");
  };
  const resetPassword = (employee: AuthUser) => {
    const password = window.prompt(`Temporary password for ${employee.full_name} (minimum 12 characters):`);
    if (password) void run(employee.id, () => adminApi.resetPassword(employee.id, password), "Temporary password set. The employee must change it at next login.");
  };

  return <main className={styles.page}>
    <header className={styles.hero}><div><span className={styles.kicker}>Access administration</span><h1>Employees & roles</h1><p>Create accounts, control responsibilities, and review security events.</p></div><button className={styles.primaryButton} onClick={() => setShowCreate(true)}><span className="material-symbols-outlined">person_add</span>Add employee</button></header>
    {error && <div className={styles.error}>{error}</div>}{message && <div className={styles.success}>{message}</div>}
    <section className={styles.userTableCard}>
      <div className={styles.tableHeader}><span>Employee</span><span>Role</span><span>Status</span><span>Last login</span><span>Actions</span></div>
      {users.map((employee) => <div className={styles.userRow} key={employee.id}>
        <div className={styles.employee}><span className={styles.avatar}>{employee.full_name.charAt(0)}</span><span><strong>{employee.full_name}</strong><small>{employee.email}</small></span></div>
        <select value={employee.roles[0] || ""} disabled={busy === employee.id} onChange={(event) => changeRole(employee, event.target.value)}>{roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}</select>
        <span className={employee.is_active ? styles.activeStatus : styles.inactiveStatus}>{employee.is_active ? "Active" : "Inactive"}{employee.must_change_password && " · password change"}</span>
        <span className={styles.muted}>{employee.last_login_at ? new Date(employee.last_login_at).toLocaleString() : "Never"}</span>
        <div className={styles.actions}><button onClick={() => resetPassword(employee)} title="Reset password"><span className="material-symbols-outlined">key</span></button><button disabled={employee.id === signedInUser?.id || busy === employee.id} onClick={() => void run(employee.id, () => adminApi.updateStatus(employee.id, !employee.is_active), employee.is_active ? "Employee deactivated." : "Employee activated.")} title={employee.is_active ? "Deactivate" : "Activate"}><span className="material-symbols-outlined">{employee.is_active ? "person_off" : "person_check"}</span></button></div>
      </div>)}
    </section>
    <section className={styles.auditCard}><header><h2><span className="material-symbols-outlined">shield_person</span>Security activity</h2></header>{audit.map((entry) => <div className={styles.auditRow} key={entry.id}><span className="material-symbols-outlined">history</span><div><strong>{entry.action.replace(/\./g, " ")}</strong><small>{entry.actor_name} · {new Date(entry.created_at).toLocaleString()}</small></div><span>{entry.target_type}</span></div>)}</section>
    {showCreate && <CreateEmployee roles={roles} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); setMessage("Employee created with a temporary password."); void load(); }} />}
  </main>;
}

function CreateEmployee({ roles, onClose, onCreated }: { roles: SystemRole[]; onClose: () => void; onCreated: () => void }) {
  const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); const form = new FormData(event.currentTarget);
    try { await adminApi.createUser({ full_name: form.get("name"), email: form.get("email"), temporary_password: form.get("password"), role_codes: [form.get("role")] }); onCreated(); }
    catch (reason) { setError((reason as Error).message); setSaving(false); }
  }
  return <div className={styles.modalBackdrop}><form className={styles.modal} onSubmit={submit}><header><div><span className={styles.kicker}>New team member</span><h2>Create employee</h2></div><button type="button" onClick={onClose}><span className="material-symbols-outlined">close</span></button></header>{error && <div className={styles.error}>{error}</div>}<label>Full name<input name="name" minLength={2} required /></label><label>Email address<input name="email" type="email" required /></label><label>Temporary password<input name="password" type="password" minLength={12} required /><small>The employee will be required to change this after login.</small></label><label>Role<select name="role" required>{roles.map((role) => <option key={role.code} value={role.code}>{role.name}</option>)}</select></label><div className={styles.modalActions}><button type="button" onClick={onClose}>Cancel</button><button className={styles.primaryButton} disabled={saving}>{saving ? "Creating…" : "Create employee"}</button></div></form></div>;
}
