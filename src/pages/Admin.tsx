import { useEffect, useState } from "react";
import { getAudit, getUsers } from "../api";
import type { AdminUser, AuditData } from "../types";
import { utc } from "../format";
import { Card, Empty } from "../components/ui";

type Loaded = { users: AdminUser[]; audit: AuditData };

export function Admin({ canAudit }: { canAudit: boolean }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [users, audit] = await Promise.all([getUsers(), canAudit ? getAudit() : Promise.resolve<AuditData>({ rows: [], verify: { events: 0, head: "", ok: true, problems: [] } })]);
        if (live) setData({ users, audit });
      } catch (e) { if (live) setError(e instanceof Error ? e.message : "error desconocido"); }
    })();
    return () => { live = false; };
  }, [canAudit]);

  if (error) return <Card title="Cuentas"><p role="alert">{error}</p></Card>;
  if (!data) return <p className="status" role="status">Cargando…</p>;
  const now = Date.now() / 1000;
  return (
    <>
      <Card title="Usuarios" wide hint="Las altas, los cambios de rol y los restablecimientos se hacen con el comando atalaya accounts en el servidor: desde acá solo se ve el estado.">
        {data.users.length === 0 ? <Empty>No hay usuarios.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Usuario</th><th>Roles</th><th>Estado</th><th>Códigos de recuperación</th><th>Alta</th></tr></thead>
              <tbody>{data.users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.id}</strong><br /><span className="small muted">{u.name}</span></td>
                  <td>{u.roles.join(", ")}</td>
                  <td>
                    {u.disabled ? <span className="badge acc-denied">Deshabilitado</span> : <span className="badge acc-completed">Activo</span>}
                    {u.locked_until > now ? <span className="badge sev-high">Bloqueado</span> : null}
                    {u.must_change ? <span className="badge sev-medium">Debe cambiar la contraseña</span> : null}
                  </td>
                  <td>{u.recovery_left}</td><td>{utc(u.created)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      {canAudit ? (
        <Card title="Auditoría de cuentas" wide hint="Cada evento incluye el hash del anterior y la base rechaza modificarlos. Quien tenga acceso al archivo puede reescribirlo: conviene anotar el último hash aparte.">
          <p>{data.audit.verify.ok ? "La cadena verifica correctamente." : "La cadena NO verifica:"} {data.audit.verify.events} evento(s).</p>
          {data.audit.verify.problems.length > 0 ? <ul className="list">{data.audit.verify.problems.map((p, i) => <li key={i} className="small">{p}</li>)}</ul> : null}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Cuándo</th><th>Quién</th><th>Acción</th><th>Sobre</th><th>Detalle</th><th>IP</th></tr></thead>
              <tbody>{data.audit.rows.map((r) => (
                <tr key={r.seq}><td className="small">{utc(r.ts)}</td><td>{r.actor}</td><td>{r.action}</td><td>{r.target}</td><td className="small">{r.detail}</td><td className="small">{r.ip}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="small muted">Último hash:</p>
          <pre className="code">{data.audit.verify.head}</pre>
        </Card>
      ) : null}
    </>
  );
}
