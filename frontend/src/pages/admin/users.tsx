import Head from "next/head";
import { FormEvent, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import Page from "@/components/Page";
import { useAuth, type AuthUser } from "@/lib/auth";
import { adminApi, type AuditEntry, type SystemRole } from "@/lib/adminApi";
import styles from "@/styles/Admin.module.css";

export default function UserManagement() {
  const { user: signedInUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<SystemRole[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [resetting, setResetting] = useState<AuthUser | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [userData, roleData, auditData] = await Promise.all([
        adminApi.users(), adminApi.roles(), adminApi.audit(20),
      ]);
      setUsers(userData.users);
      setRoles(roleData.roles);
      setAudit(auditData.logs);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void Promise.resolve().then(load); }, []);

  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      await load();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy("");
    }
  };

  const changeRole = (employee: AuthUser, code: string) => {
    void run(employee.id, () => adminApi.updateRoles(employee.id, [code]), "Role updated.");
  };

  return (
    <>
      <Head>
        <title>Employees and roles | NABCO</title>
      </Head>
      <Page
        eyebrow="Administration"
        title="Employees and roles"
        description="Create accounts, control responsibilities and review security events."
        actions={
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setShowCreate(true)}>
            <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
            Add employee
          </button>
        }
      >
        <div className={styles.messages} aria-live="polite">
          {error && (
            <div className="ui-alert ui-alert-danger" role="alert">
              <span className="material-symbols-outlined" aria-hidden="true">error</span>
              <span>{error}</span>
            </div>
          )}
          {message && (
            <div className="ui-alert ui-alert-success">
              <span className="material-symbols-outlined" aria-hidden="true">check_circle</span>
              <span>{message}</span>
            </div>
          )}
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <caption className="ui-sr-only">Employees</caption>
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Last login</th>
                <th scope="col"><span className="ui-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading &&
                [0, 1, 2, 3].map((n) => (
                  <tr key={n}>
                    <td colSpan={5}><div className={`ui-skeleton ${styles.skelRow}`} /></td>
                  </tr>
                ))}
              {!loading && users.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    No employees yet. Add the first employee to get started.
                  </td>
                </tr>
              )}
              {users.map((employee) => {
                const self = employee.id === signedInUser?.id;
                return (
                  <tr key={employee.id}>
                    <td>
                      <div className={styles.employee}>
                        <span className={styles.avatar} aria-hidden="true">
                          {employee.full_name.charAt(0).toUpperCase()}
                        </span>
                        <span className={styles.employeeText}>
                          <strong>{employee.full_name}{self && <span className={styles.you}> (you)</span>}</strong>
                          <small>{employee.email}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <select
                        className={`ui-select ${styles.roleSelect}`}
                        aria-label={`Role for ${employee.full_name}`}
                        value={employee.roles[0] || ""}
                        disabled={busy === employee.id}
                        onChange={(event) => changeRole(employee, event.target.value)}
                      >
                        {roles.map((role) => (
                          <option key={role.code} value={role.code}>{role.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className={styles.statusCell}>
                        <span className={`ui-badge ${employee.is_active ? "ui-badge-success" : ""}`}>
                          {employee.is_active ? "Active" : "Inactive"}
                        </span>
                        {employee.must_change_password && (
                          <span className="ui-badge ui-badge-warning">Password change due</span>
                        )}
                      </div>
                    </td>
                    <td className={styles.muted}>
                      {employee.last_login_at ? new Date(employee.last_login_at).toLocaleString() : "Never"}
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className="ui-btn ui-btn-sm"
                          onClick={() => setResetting(employee)}
                          disabled={busy === employee.id}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">key</span>
                          Reset password
                        </button>
                        <button
                          type="button"
                          className="ui-btn ui-btn-sm"
                          disabled={self || busy === employee.id}
                          onClick={() =>
                            void run(
                              employee.id,
                              () => adminApi.updateStatus(employee.id, !employee.is_active),
                              employee.is_active ? "Employee deactivated." : "Employee activated.",
                            )
                          }
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">
                            {employee.is_active ? "person_off" : "person_check"}
                          </span>
                          {employee.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <section className={styles.audit} aria-labelledby="audit-title">
          <h2 id="audit-title" className="ui-section-title">Security activity</h2>
          <div className="ui-card">
            {loading ? (
              <div className={`ui-skeleton ${styles.skelPanel}`} />
            ) : audit.length === 0 ? (
              <p className={styles.empty}>No security events recorded yet.</p>
            ) : (
              <ul className={styles.list}>
                {audit.map((entry) => (
                  <li className={styles.row} key={entry.id}>
                    <div className={styles.rowText}>
                      <strong>{entry.action.replace(/\./g, " ")}</strong>
                      <small>{entry.actor_name} · {new Date(entry.created_at).toLocaleString()}</small>
                    </div>
                    <span className="ui-badge">{entry.target_type}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </Page>

      <CreateEmployee
        open={showCreate}
        roles={roles}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          setMessage("Employee created with a temporary password.");
          void load();
        }}
      />
      <ResetPassword
        employee={resetting}
        onClose={() => setResetting(null)}
        onDone={() => {
          setResetting(null);
          setMessage("Temporary password set. The employee must change it at next login.");
          void load();
        }}
      />
    </>
  );
}

function CreateEmployee({ open, roles, onClose, onCreated }: { open: boolean; roles: SystemRole[]; onClose: () => void; onCreated: () => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await adminApi.createUser({
        full_name: form.get("name"),
        email: form.get("email"),
        temporary_password: form.get("password"),
        role_codes: [form.get("role")],
      });
      setSaving(false);
      onCreated();
    } catch (reason) {
      setError((reason as Error).message);
      setSaving(false);
    }
  }

  const close = () => {
    setError("");
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Create employee"
      description="They will be asked to change the temporary password after their first sign in."
      onClose={close}
      busy={saving}
      size="sm"
      footer={
        <>
          <button type="button" className="ui-btn" onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" form="create-employee-form" className="ui-btn ui-btn-primary" disabled={saving}>
            {saving ? "Creating" : "Create employee"}
          </button>
        </>
      }
    >
      <form id="create-employee-form" className={styles.form} onSubmit={submit}>
        {error && (
          <div className="ui-alert ui-alert-danger" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{error}</span>
          </div>
        )}
        <div className="ui-field">
          <label className="ui-label" htmlFor="emp-name">Full name</label>
          <input id="emp-name" name="name" className="ui-input" minLength={2} autoComplete="off" data-autofocus required />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="emp-email">Email address</label>
          <input id="emp-email" name="email" type="email" className="ui-input" autoComplete="off" required />
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="emp-password">Temporary password</label>
          <input id="emp-password" name="password" type="password" className="ui-input" minLength={12} autoComplete="new-password" aria-describedby="emp-password-hint" required />
          <span id="emp-password-hint" className="ui-hint">At least 12 characters.</span>
        </div>
        <div className="ui-field">
          <label className="ui-label" htmlFor="emp-role">Role</label>
          <select id="emp-role" name="role" className="ui-select" required>
            {roles.map((role) => (
              <option key={role.code} value={role.code}>{role.name}</option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}

function ResetPassword({ employee, onClose, onDone }: { employee: AuthUser | null; onClose: () => void; onDone: () => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employee) return;
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await adminApi.resetPassword(employee.id, String(form.get("password") || ""));
      setSaving(false);
      onDone();
    } catch (reason) {
      setError((reason as Error).message);
      setSaving(false);
    }
  }

  const close = () => {
    setError("");
    onClose();
  };

  return (
    <Modal
      open={Boolean(employee)}
      title="Reset password"
      description={employee ? `Set a temporary password for ${employee.full_name}.` : undefined}
      onClose={close}
      busy={saving}
      size="sm"
      footer={
        <>
          <button type="button" className="ui-btn" onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" form="reset-password-form" className="ui-btn ui-btn-primary" disabled={saving}>
            {saving ? "Saving" : "Set temporary password"}
          </button>
        </>
      }
    >
      <form id="reset-password-form" className={styles.form} onSubmit={submit}>
        {error && (
          <div className="ui-alert ui-alert-danger" role="alert">
            <span className="material-symbols-outlined" aria-hidden="true">error</span>
            <span>{error}</span>
          </div>
        )}
        <div className="ui-field">
          <label className="ui-label" htmlFor="reset-password">Temporary password</label>
          <input id="reset-password" name="password" type="password" className="ui-input" minLength={12} autoComplete="new-password" aria-describedby="reset-password-hint" data-autofocus required />
          <span id="reset-password-hint" className="ui-hint">At least 12 characters. The employee must change it at next sign in.</span>
        </div>
      </form>
    </Modal>
  );
}
