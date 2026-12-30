import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import ProfileScreen from '@/app/(tabs)/profile';
import { useAuth } from '@/hooks/AuthContext';
import { useTracking } from '@/hooks/TrackingContext';

jest.mock('@/hooks/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));

const signOut = jest.fn();
const updateUserProfile = jest.fn();

const setup = (email?: string) => {
  (useAuth as jest.Mock).mockReturnValue({ signOut, user: email ? { email } : null });
  (useTracking as jest.Mock).mockReturnValue({
    userProfile: { displayName: 'Jane', defaultVolumePresetId: 'glass' },
    updateUserProfile,
  });
  return render(<ProfileScreen />);
};

describe('ProfileScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows who is signed in', () => {
    const { getByText } = setup('jane@example.com');

    expect(getByText('Signed in as')).toBeTruthy();
    expect(getByText('jane@example.com')).toBeTruthy();
  });

  it('omits the signed-in card when there is no email', () => {
    const { queryByText } = setup();

    expect(queryByText('Signed in as')).toBeNull();
  });

  it('loads the saved profile into the form', () => {
    const { getByTestId } = setup('jane@example.com');

    expect(getByTestId('profile-name-input').props.value).toBe('Jane');
  });

  it('signs out when the button is pressed', () => {
    const { getByText } = setup('jane@example.com');

    fireEvent.press(getByText('Sign Out'));

    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
