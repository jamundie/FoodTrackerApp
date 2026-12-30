import { fireEvent } from '@testing-library/react-native';
import React from 'react';
import HomeScreen from '@/app/(tabs)/index';
import { renderWithTracking } from '@/test-utils/renderWithTracking';
import { fetchEntryCounts } from '@/lib/trackingService';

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

  it('renders the overview buttons', async () => {
    const { getByText, getByTestId } = await renderWithTracking(<HomeScreen />);

    expect(getByText(/Food Intake/i)).toBeTruthy();
    // Use getAllByText for Water Intake since it might appear multiple times
    expect(getByTestId('water-intake-button')).toBeTruthy();
    expect(getByText(/Sleep/i)).toBeTruthy();
    expect(getByTestId('bowel-button')).toBeTruthy();
  });

  it('shows the Sleep card as disabled "Coming Soon" and does nothing when pressed', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const { getByTestId, getByText } = await renderWithTracking(<HomeScreen />);

    expect(getByText('Coming Soon')).toBeTruthy();
    expect(getByTestId('sleep-button').props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(getByTestId('sleep-button'));

    expect(mockPush).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('calls router.push when Food Intake is pressed', async () => {
    const { getByTestId } = await renderWithTracking(<HomeScreen />);

    fireEvent.press(getByTestId('food-intake-button'));

    expect(mockPush).toHaveBeenCalledWith('/food');
  });

  it('calls router.push when Water Intake button is pressed', async () => {
    const { getByTestId } = await renderWithTracking(<HomeScreen />);

    fireEvent.press(getByTestId('water-intake-button'));

    expect(mockPush).toHaveBeenCalledWith('/water');
  });

  it('renders the progress snapshot section', async () => {
    const { getByText } = await renderWithTracking(<HomeScreen />);

    expect(getByText(/Progress Snapshot/i)).toBeTruthy();
  });
  it('renders the recent activities section', async () => {
    const { getByText } = await renderWithTracking(<HomeScreen />);

    expect(getByText(/Recent Activities/i)).toBeTruthy();
  });

  it('calls router.push when Bowel is pressed', async () => {
    const { getByTestId } = await renderWithTracking(<HomeScreen />);

    fireEvent.press(getByTestId('bowel-button'));

    expect(mockPush).toHaveBeenCalledWith('/bowel');
  });

  it('shows the stored totals on each card, not just the loaded entries', async () => {
    (fetchEntryCounts as jest.Mock).mockResolvedValueOnce({ food: 42, water: 7, bowel: 13 });
    const { findByText } = await renderWithTracking(<HomeScreen />);

    expect(await findByText('42 entries')).toBeTruthy();
    expect(await findByText('7 glasses')).toBeTruthy();
    expect(await findByText('13 entries')).toBeTruthy();
  });
});
