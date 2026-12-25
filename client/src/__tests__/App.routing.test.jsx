import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App.jsx';
import { resetMockAuthState, setAccessToken } from '../services/api.js';

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  beforeEach(() => {
    resetMockAuthState();
    setAccessToken(null);
    sessionStorage.clear();
    localStorage.clear();
  });

  it('menampilkan halaman Login di /login', () => {
    renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('mengalihkan / ke /login saat tidak ada sesi', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('mengalihkan /overview ke /login saat tidak ada token', () => {
    renderAt('/overview');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Overview' })).not.toBeInTheDocument();
  });

  it('mengalihkan /alerts ke /login saat tidak ada token', () => {
    renderAt('/alerts');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Alerts' })).not.toBeInTheDocument();
  });

  it('mengalihkan /stocks/:symbol ke /login saat tidak ada token', () => {
    renderAt('/stocks/BBCA');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Stock Detail' })).not.toBeInTheDocument();
  });

  it('mengalihkan /upgrade ke /login saat tidak ada token', () => {
    renderAt('/upgrade');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Upgrade' })).not.toBeInTheDocument();
  });

  it('menampilkan Overview di /overview saat token valid', () => {
    setAccessToken('mock-access-token');
    renderAt('/overview');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  });

  it('menampilkan Alerts di /alerts saat token valid', () => {
    setAccessToken('mock-access-token');
    renderAt('/alerts');
    expect(screen.getByRole('heading', { name: 'Alerts' })).toBeInTheDocument();
  });

  it('menampilkan StockDetail di /stocks/:symbol saat token valid', () => {
    setAccessToken('mock-access-token');
    renderAt('/stocks/BBCA');
    expect(screen.getByRole('heading', { name: 'Stock Detail' })).toBeInTheDocument();
    expect(screen.getByText('BBCA')).toBeInTheDocument();
  });

  it('menampilkan Upgrade di /upgrade saat token valid', () => {
    setAccessToken('mock-access-token');
    renderAt('/upgrade');
    expect(screen.getByRole('heading', { name: 'Upgrade' })).toBeInTheDocument();
  });

  it('mengalihkan / ke /overview saat token valid', () => {
    setAccessToken('mock-access-token');
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  });

  it('mount baru merender /overview jika sessionStorage masih berisi token', () => {
    sessionStorage.setItem('monsaham_access_token', 'stored-token');
    renderAt('/overview');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Masuk ke dashboard' })).not.toBeInTheDocument();
  });
});
