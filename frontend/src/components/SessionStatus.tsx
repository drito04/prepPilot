import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Alert } from './Alert';
import { AuthCard } from './AuthCard';
import { Button } from './Button';
import { Loading } from './Loading';

export function SessionStatus() {
  const { error, signOut, accountMenu } = useAuth();
  return (
    <AuthCard title={error ? 'Account access' : 'Connecting to your account'}
      footer={<Link to="/">Back to PrepPilot</Link>}>
      {error ? <>
        <Alert variant="error">{error}</Alert>
        <Button onClick={() => window.location.reload()}>Try again</Button>
        {accountMenu && <Button variant="secondary" onClick={() => void signOut()}>Sign out</Button>}
      </> : <Loading label="Checking your session…" />}
    </AuthCard>
  );
}
