import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SignInScreen from '@/app/(auth)/sign-in';
import { router } from 'expo-router';

const mockSignIn = jest.fn();

jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/hooks/AuthContext', () => ({ useAuth: () => ({ signIn: mockSignIn }) }));

const renderScreen = () => render(<SignInScreen />);

const type = (api: ReturnType<typeof renderScreen>, email: string, password: string) => {
  fireEvent.changeText(api.getByPlaceholderText('you@example.com'), email);
  fireEvent.changeText(api.getByPlaceholderText('••••••••'), password);
};

describe('SignInScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignIn.mockResolvedValue({ error: null });
  });

  it.each([
    ['email', '', 'secret'],
    ['password', 'a@b.com', ''],
    ['both fields', '', ''],
  ])('asks for credentials when %s is empty, without calling the server', (_f, email, password) => {
    const api = renderScreen();
    type(api, email, password);

    fireEvent.press(api.getByText('Sign In'));

    expect(api.getByText('Please enter your email and password.')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('signs in with the trimmed email and the password as typed', async () => {
    const api = renderScreen();
    type(api, '  a@b.com  ', ' pass word ');

    fireEvent.press(api.getByText('Sign In'));

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith('a@b.com', ' pass word '));
  });

  it("shows the server's message when sign-in fails", async () => {
    mockSignIn.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    const api = renderScreen();
    type(api, 'a@b.com', 'wrong');

    fireEvent.press(api.getByText('Sign In'));

    expect(await api.findByText('Invalid login credentials')).toBeTruthy();
  });

  it('clears an earlier error when the next attempt starts', async () => {
    mockSignIn.mockResolvedValueOnce({ error: { message: 'Invalid login credentials' } });
    const api = renderScreen();
    type(api, 'a@b.com', 'wrong');
    fireEvent.press(api.getByText('Sign In'));
    await api.findByText('Invalid login credentials');

    fireEvent.press(api.getByText('Sign In'));

    await waitFor(() => expect(api.queryByText('Invalid login credentials')).toBeNull());
  });

  it('shows a spinner and blocks a second press while signing in', async () => {
    let finish: (v: { error: null }) => void = () => {};
    mockSignIn.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const api = renderScreen();
    type(api, 'a@b.com', 'secret');

    fireEvent.press(api.getByText('Sign In'));

    await waitFor(() => expect(api.queryByText('Sign In')).toBeNull());
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    finish({ error: null });
    expect(await api.findByText('Sign In')).toBeTruthy();
  });

  it('does not navigate itself on success: the auth state redirects', async () => {
    const api = renderScreen();
    type(api, 'a@b.com', 'secret');

    fireEvent.press(api.getByText('Sign In'));

    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('links to the sign-up screen', () => {
    const api = renderScreen();

    fireEvent.press(api.getByText('Sign Up'));

    expect(router.replace).toHaveBeenCalledWith('/(auth)/sign-up');
  });

  it.each([
    ['email', 'you@example.com'],
    ['password', '••••••••'],
  ])('highlights the %s field while it has focus', (_field, placeholder) => {
    const { getByPlaceholderText } = renderScreen();
    const input = () => getByPlaceholderText(placeholder);
    const styleOf = () => JSON.stringify(input().props.style);
    const idle = styleOf();

    fireEvent(input(), 'focus');
    const focused = styleOf();
    fireEvent(input(), 'blur');

    expect(focused).not.toBe(idle);
    expect(styleOf()).toBe(idle);
  });
});
