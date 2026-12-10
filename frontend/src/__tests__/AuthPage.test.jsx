import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthPage from '../pages/auth/AuthPage';

const login = vi.fn();
vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ login, signup: vi.fn(), socialLogin: vi.fn(), isAuthenticated: false, user: null }),
}));
vi.mock('../config/firebase', () => ({ auth: null, googleProvider: null, githubProvider: null }));

const renderPage = () => render(
  <MemoryRouter>
    <AuthPage />
  </MemoryRouter>
);

describe('AuthPage sign in', () => {
  it('shows field errors without starting a request for empty credentials', () => {
    login.mockClear();
    const { container } = renderPage();

    fireEvent.submit(container.querySelector('#b-container form'));

    const signIn = within(container.querySelector('#b-container'));
    expect(signIn.getByText('Email is required')).toBeInTheDocument();
    expect(signIn.getByText('Password is required')).toBeInTheDocument();
    expect(container.querySelector('#b-container .form__button')).toHaveTextContent('SIGN IN');
    expect(login).not.toHaveBeenCalled();
  });

  it('submits valid credentials and clears the loading state after a failed response', async () => {
    login.mockReset().mockResolvedValue({ success: false, error: 'Invalid credentials' });
    const { container } = renderPage();
    fireEvent.change(container.querySelector('#b-container input[name="email"]'), {
      target: { value: ' test@example.com ' },
    });
    fireEvent.change(container.querySelector('#b-container input[name="password"]'), {
      target: { value: 'password123' },
    });

    fireEvent.submit(container.querySelector('#b-container form'));

    await waitFor(() => expect(login).toHaveBeenCalledWith('test@example.com', 'password123'));
    expect(await screen.findAllByText('Invalid credentials')).not.toHaveLength(0);
    expect(container.querySelector('#b-container .form__button')).toHaveTextContent('SIGN IN');
  });
});
