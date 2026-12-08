import { changePassword } from '@/app/actions/auth';

export const dynamic = 'force-dynamic';

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  return (
    <>
      <div className="topbar">
        <h1>Account</h1>
      </div>
      <div className="panel" style={{ maxWidth: 480 }}>
        <h2>Change password</h2>
        {ok ? <div className="notice ok">Password updated.</div> : null}
        {error ? <div className="notice err">{error}</div> : null}
        <form action={changePassword}>
          <div className="field">
            <label htmlFor="current">Current password</label>
            <input id="current" name="current" type="password" autoComplete="current-password" required />
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="next">New password</label>
            <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
            <div className="help">At least 8 characters; 12 or more is strongly recommended.</div>
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="confirm">Confirm new password</label>
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div style={{ marginTop: 16 }}>
            <button type="submit">Update password</button>
          </div>
        </form>
      </div>
    </>
  );
}
