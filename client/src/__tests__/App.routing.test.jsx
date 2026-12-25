import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../App.jsx';

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('menampilkan halaman Login di /login', () => {
    renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('mengalihkan / ke /login', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Masuk ke dashboard' })).toBeInTheDocument();
  });

  it('menampilkan placeholder Overview di /overview', () => {
    renderAt('/overview');
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
  });

  it('menampilkan placeholder Alerts di /alerts', () => {
    renderAt('/alerts');
    expect(screen.getByRole('heading', { name: 'Alerts' })).toBeInTheDocument();
  });

  it('menampilkan placeholder StockDetail di /stocks/:symbol', () => {
    renderAt('/stocks/BBCA');
    expect(screen.getByRole('heading', { name: 'Stock Detail' })).toBeInTheDocument();
    expect(screen.getByText('BBCA')).toBeInTheDocument();
  });

  it('menampilkan placeholder Upgrade di /upgrade', () => {
    renderAt('/upgrade');
    expect(screen.getByRole('heading', { name: 'Upgrade' })).toBeInTheDocument();
  });
});
