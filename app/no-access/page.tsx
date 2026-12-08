import { logout } from '@/app/actions/auth';

export default function NoAccess() {
  return (
    <div className="login-wrap">
      <form className="login-box" action={logout}>
        <h1>No access</h1>
        <p>This account has not been activated for this system. Sign out and use the administrator login.</p>
        <button type="submit">Sign out</button>
      </form>
    </div>
  );
}
