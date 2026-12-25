import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { resetMockAuthState, setAccessToken } from '../services/api.js';

function renderProtected(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>Halaman login</p>} />
          <Route
            path="/overview"
            element={(
              <ProtectedRoute>
                <p>Konten terlindungi</p>
              </ProtectedRoute>
            )}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    resetMockAuthState();
    setAccessToken(null);
  });

  it('mengalihkan pengguna tanpa token ke /login', () => {
    renderProtected('/overview');

    expect(screen.getByText('Halaman login')).toBeInTheDocument();
    expect(screen.queryByText('Konten terlindungi')).not.toBeInTheDocument();
  });

  it('merender konten terlindungi saat token valid', () => {
    setAccessToken('mock-access-token');
    renderProtected('/overview');

    expect(screen.getByText('Konten terlindungi')).toBeInTheDocument();
    expect(screen.queryByText('Halaman login')).not.toBeInTheDocument();
  });
});
