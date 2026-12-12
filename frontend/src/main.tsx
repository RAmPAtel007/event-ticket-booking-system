import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { createAuthApi } from './api/auth-api';
import { createHttpClient } from './api/http-client';
import { AuthProvider } from './auth/AuthProvider';
import { createSessionStore } from './auth/session-store';
import './index.css';
import { AppRoutes } from './routes/AppRoutes';

// Composition root: the one place real dependencies are created and wired together.
const sessionStore = createSessionStore(window.localStorage);
const http = createHttpClient({
  baseUrl: import.meta.env.VITE_API_URL ?? '/api',
  fetch: window.fetch.bind(window),
  getToken: () => sessionStore.getSession()?.token ?? null,
  // The server refused our token (expired or revoked): sign out everywhere at once.
  onUnauthorized: () => sessionStore.clear(),
});
const authApi = createAuthApi(http);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AuthProvider authApi={authApi} sessionStore={sessionStore}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
