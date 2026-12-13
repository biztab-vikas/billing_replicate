import { useState } from 'react';
import type { FormEvent } from 'react';
import './login.css';

export function LoginPage({ onLogin }: { onLogin: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onLogin(email);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="login-screen">
    <section className="login-card" aria-labelledby="login-title">
      <a className="login-brand" href="/" aria-label="iTASK home">BIZTAB<span>.</span></a>
      <img className="login-logo" src="/itab-logo.png" alt="iTAB"/>
      <p className="login-eyebrow">Bussiness Billing Softwear. </p>
      <h1 id="login-title">Welcome back </h1>
      <p className="login-description">Sign in with your registered Billing email to open your workspace.</p>
      <form className="login-form" onSubmit={submit}>
        <label htmlFor="login-email">Work email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={event => setEmail(event.target.value)}
          required
          autoFocus
        />
        {error && <p className="login-error" role="alert">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Checking account…' : 'Continue to Billing'}
          {!loading && <span aria-hidden="true">→</span>}
        </button>
      </form>
      <p className="login-notice">Testing sign-in checks the registered email and assigned roles only. It does not verify a password or identity.</p>
    </section>
  </main>;
}
