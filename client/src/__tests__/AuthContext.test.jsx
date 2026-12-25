import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';
import { getAccessToken, resetMockAuthState, setAccessToken } from '../services/api.js';

function AuthProbe() {
  const { token, user, login, logout, isAuthenticated } = useAuth();

  return (
    <div>
      <p>{isAuthenticated ? 'authenticated' : 'anonymous'}</p>
      <p>{token || 'no-token'}</p>
      <p>{user?.name || 'no-user'}</p>
      <button
        type="button"
        onClick={() => login('session-token', { id: 1, telegramId: '123456789', name: 'Pengguna Mock' })}
      >
        Login
      </button>
      <button type="button" onClick={() => logout()}>Logout</button>
    </div>
  );
}

function renderAuthProbe() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    resetMockAuthState();
    setAccessToken(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  it('mulai tanpa sesi dan tanpa token', () => {
    renderAuthProbe();

    expect(screen.getByText('anonymous')).toBeInTheDocument();
    expect(screen.getByText('no-token')).toBeInTheDocument();
    expect(screen.getByText('no-user')).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();
  });

  it('login menyimpan hanya JWT di sessionStorage, bukan localStorage atau tier', () => {
    const localSetItem = vi.spyOn(window.localStorage, 'setItem');
    renderAuthProbe();

    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    expect(screen.getByText('authenticated')).toBeInTheDocument();
    expect(screen.getByText('session-token')).toBeInTheDocument();
    expect(screen.getByText('Pengguna Mock')).toBeInTheDocument();
    expect(getAccessToken()).toBe('session-token');
    expect(sessionStorage.getItem('monsaham_access_token')).toBe('session-token');
    expect(sessionStorage.getItem('tier')).toBeNull();
    expect(sessionStorage.getItem('user')).toBeNull();
    expect(localStorage.getItem('monsaham_access_token')).toBeNull();
    expect(localSetItem).not.toHaveBeenCalled();
  });

  it('logout menghapus token dari memori dan sessionStorage', () => {
    renderAuthProbe();

    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));

    expect(screen.getByText('anonymous')).toBeInTheDocument();
    expect(screen.getByText('no-token')).toBeInTheDocument();
    expect(getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('monsaham_access_token')).toBeNull();
  });

  it('mount baru AuthProvider memakai token sessionStorage tanpa login ulang', () => {
    sessionStorage.setItem('monsaham_access_token', 'stored-token');

    renderAuthProbe();

    expect(screen.getByText('authenticated')).toBeInTheDocument();
    expect(screen.getByText('stored-token')).toBeInTheDocument();
    expect(getAccessToken()).toBe('stored-token');
  });

  it('useAuth melempar error jika dipakai di luar AuthProvider', () => {
    expect(() => render(
      <MemoryRouter>
        <AuthProbe />
      </MemoryRouter>,
    )).toThrow('useAuth harus dipakai di dalam AuthProvider');
  });
});
