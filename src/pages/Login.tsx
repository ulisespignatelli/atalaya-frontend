import { useState, type FormEvent } from "react";
import { changePassword, login, verifyMfa } from "../api";
import type { SessionUser } from "../types";

const message = (e: unknown) => (e instanceof Error ? e.message : "error desconocido");

/** Ingreso en dos pasos: contraseña y después el código de la app de autenticación (o un código de recuperación). */
export function Login({ onDone, notice }: { onDone: (u: SessionUser) => void; notice?: string }) {
  const [step, setStep] = useState<"password" | "code">("password");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function first(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      setChallenge(await login(user.trim(), password));
      setPassword("");  // la contraseña no queda en memoria más de lo necesario
      setStep("code");
    } catch (err) { setError(message(err)); } finally { setBusy(false); }
  }
  async function second(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      onDone(await verifyMfa(challenge, code.trim()));
    } catch (err) {
      setError(message(err)); setCode("");
    } finally { setBusy(false); }
  }

  return (
    <div className="login">
      <div className="card">
        <h1><span className="logo" aria-hidden="true">▲</span> Atalaya</h1>
        {notice ? <p className="status" role="status">{notice}</p> : null}
        {step === "password" ? (
          <form onSubmit={(e) => void first(e)}>
            <label>Usuario<input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" maxLength={64} required autoFocus /></label>
            <label>Contraseña<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={1024} required /></label>
            {error ? <p className="error" role="alert">{error}</p> : null}
            <button className="primary" disabled={busy}>Continuar</button>
          </form>
        ) : (
          <form onSubmit={(e) => void second(e)}>
            <p className="muted">Ingresá el código de 6 dígitos de tu app de autenticación, o un código de recuperación.</p>
            <label>Código<input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode="text" maxLength={19} required autoFocus /></label>
            {error ? <p className="error" role="alert">{error}</p> : null}
            <button className="primary" disabled={busy}>Ingresar</button>
            <button type="button" onClick={() => { setStep("password"); setCode(""); setError(""); }}>Volver</button>
          </form>
        )}
      </div>
    </div>
  );
}

/** Cambio de contraseña obligatorio en el primer ingreso (y cuando un administrador regenera las credenciales). */
export function ChangePassword({ user, onDone }: { user: SessionUser; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== again) { setError("las contraseñas nuevas no coinciden"); return; }
    setBusy(true); setError("");
    try {
      await changePassword(current, next, code.trim());
      setCurrent(""); setNext(""); setAgain("");
      onDone();
    } catch (err) { setError(message(err)); setCode(""); } finally { setBusy(false); }
  }

  return (
    <div className="login">
      <div className="card">
        <h1>Cambiá tu contraseña</h1>
        <p className="muted">Hola {user.name || user.user}. La contraseña actual es temporal: elegí una nueva (12 caracteres o más, que no sea común ni contenga tu usuario). Después tenés que volver a ingresar.</p>
        <form onSubmit={(e) => void submit(e)}>
          <label>Contraseña actual<input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" maxLength={1024} required /></label>
          <label>Contraseña nueva<input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label>Repetila<input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label>Código de la app (6 dígitos, uno nuevo)<input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode="numeric" maxLength={6} required /></label>
          {error ? <p className="error" role="alert">{error}</p> : null}
          <button className="primary" disabled={busy}>Cambiar contraseña</button>
        </form>
      </div>
    </div>
  );
}
