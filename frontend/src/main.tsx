import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import { AuthProvider } from './auth/AuthProvider';
import { ClerkAuthProvider } from './auth/ClerkAuthProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

const publishableKey: string = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? '';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        {publishableKey ? (
          <ClerkAuthProvider publishableKey={publishableKey}>
            <App clerkKey={publishableKey} />
          </ClerkAuthProvider>
        ) : <AuthProvider><App /></AuthProvider>}
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
