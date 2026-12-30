import { render, fireEvent } from '@testing-library/react-native';
import React from 'react';
import HomeScreen from '@/app/(tabs)/index';
import { TrackingProvider } from '@/hooks/TrackingContext';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe('HomeScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders the overview buttons', () => {
    const { getByText, getByTestId } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    expect(getByText(/Food Intake/i)).toBeTruthy();
    // Use getAllByText for Water Intake since it might appear multiple times
    expect(getByTestId('water-intake-button')).toBeTruthy();
    expect(getByText(/Sleep/i)).toBeTruthy();
    expect(getByTestId('bowel-button')).toBeTruthy();
  });

  it('shows the Sleep card as disabled "Coming Soon" and does nothing when pressed', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const { getByTestId, getByText } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    expect(getByText('Coming Soon')).toBeTruthy();
    expect(getByTestId('sleep-button').props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(getByTestId('sleep-button'));

    expect(mockPush).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('calls router.push when Food Intake is pressed', () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    fireEvent.press(getByTestId('food-intake-button'));

    expect(mockPush).toHaveBeenCalledWith('/food');
  });

  it('calls router.push when Water Intake button is pressed', () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    fireEvent.press(getByTestId('water-intake-button'));

    expect(mockPush).toHaveBeenCalledWith('/water');
  });

  it('renders the progress snapshot section', () => {
    const { getByText } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    expect(getByText(/Progress Snapshot/i)).toBeTruthy();
  });
  it('renders the recent activities section', () => {
    const { getByText } = render(
      <TrackingProvider>
        <HomeScreen />
      </TrackingProvider>,
    );

    expect(getByText(/Recent Activities/i)).toBeTruthy();
  });
});
