import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import BowelScreen from '@/app/(tabs)/bowel';
import { TrackingProvider } from '@/hooks/TrackingContext';
import { fetchBowelEntries, updateBowelEntry, deleteBowelEntry } from '@/lib/trackingService';
import { BowelEntry } from '@/types/tracking';

const stored: BowelEntry = {
  id: 'b1',
  timestamp: new Date().toISOString(),
  falseAlarm: false,
  bristolType: 3,
  urgency: 'none',
  hasBlood: false,
  painLevel: 0,
  notes: 'original note',
};

// The screen renders the full bowel form plus an edit modal, which is slow under a parallel Jest run.
const SLOW = { timeout: 5000 };

const renderScreen = async () => {
  (fetchBowelEntries as jest.Mock).mockResolvedValueOnce([stored]);
  const utils = render(
    <TrackingProvider>
      <BowelScreen />
    </TrackingProvider>,
  );
  await utils.findByTestId('edit-bowel-entry-b1', {}, SLOW);
  return utils;
};

describe('Bowel screen edit and delete', () => {
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => {
    alertSpy.mockRestore();
    jest.clearAllMocks();
  });

  it('opens the edit modal for the pressed entry and saves changes to the list', async () => {
    const { getByTestId, getByDisplayValue, queryByTestId, findByText } = await renderScreen();

    fireEvent.press(getByTestId('edit-bowel-entry-b1'));
    fireEvent.changeText(getByDisplayValue('original note'), 'edited note');
    fireEvent.press(getByTestId('edit-bowel-modal-save'));

    await waitFor(() => expect(queryByTestId('edit-bowel-modal-save')).toBeNull(), SLOW);
    expect(updateBowelEntry).toHaveBeenCalledWith(
      'test-user-id',
      expect.objectContaining({ id: 'b1', notes: 'edited note' }),
    );
    expect(await findByText('edited note', {}, SLOW)).toBeTruthy();
  });

  it('removes the entry from the list after a confirmed delete', async () => {
    const { getByTestId, queryByTestId } = await renderScreen();

    fireEvent.press(getByTestId('delete-bowel-entry-b1'));
    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => Promise<void> }[];
    await act(() => buttons.find((b) => b.text === 'Delete')!.onPress!());

    expect(deleteBowelEntry).toHaveBeenCalledWith('test-user-id', 'b1');
    expect(queryByTestId('edit-bowel-entry-b1')).toBeNull();
  });

  it('keeps the entry and alerts when the delete fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    (deleteBowelEntry as jest.Mock).mockRejectedValueOnce(new Error('denied'));
    const { getByTestId } = await renderScreen();

    fireEvent.press(getByTestId('delete-bowel-entry-b1'));
    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => Promise<void> }[];
    await act(() => buttons.find((b) => b.text === 'Delete')!.onPress!());

    expect(getByTestId('edit-bowel-entry-b1')).toBeTruthy();
    expect(alertSpy).toHaveBeenLastCalledWith('Error', 'Failed to delete entry. Please try again.');
  });
});
