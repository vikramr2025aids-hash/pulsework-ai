import { useState } from "react";

const apiUrl = import.meta.env.VITE_API_URL ?? "";

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`${apiUrl}/api/users/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { email, password } : { name, email, password }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? "The request couldn't be completed.");
      onAuthenticated(body.data);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The request couldn't be completed.");
    } finally {
      setSubmitting(false);
    }
  };

  const changeMode = () => {
    setMode((current) => current === "login" ? "register" : "login");
    setError("");
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="brand auth-brand" href="/" aria-label="PulseWorks AI home">
          <span className="brand-mark"><span /></span>
          <span>pulseworks<span className="brand-ai">.ai</span></span>
        </a>
        <h1 id="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p>{mode === "login" ? "Sign in to continue to your workspace." : "Join your team on PulseWorks AI."}</p>
        <form onSubmit={submit}>
          {mode === "register" && (
            <label className="form-field">
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required maxLength={80} />
            </label>
          )}
          <label className="form-field">
            <span>Email</span>
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required maxLength={254} />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={128} />
            {mode === "register" && <small className="auth-hint">Use at least 8 characters.</small>}
          </label>
          {error && <p className="submit-error" role="alert">{error}</p>}
          <button className="button button--primary auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
        <div className="auth-switch">
          {mode === "login" ? "New to PulseWorks?" : "Already have an account?"}
          <button type="button" onClick={changeMode}>{mode === "login" ? "Create an account" : "Sign in"}</button>
        </div>
      </section>
    </main>
  );
}
