import { login } from '@/app/actions/auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="login-wrap">
      <form className="login-box" action={login}>
        <h1>Manufacturing Intelligence</h1>
        <p>Sign in to continue</p>
        {error ? <div className="notice err">Invalid ID or password.</div> : null}
        <div className="field">
          <label htmlFor="username">Login ID</label>
          <input id="username" name="username" type="text" autoComplete="username" required autoFocus />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button type="submit">Sign in</button>
      </form>
    </div>
  );
}
