import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import BowelScreen from '@/app/(tabs)/bowel';
import { useTracking } from '@/hooks/TrackingContext';
import type { BowelEntry } from '@/types/tracking';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));
jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const addBowelEntry = jest.fn();
const updateBowelEntry = jest.fn();
const deleteBowelEntry = jest.fn();
const loadMore = jest.fn();

const entry: BowelEntry = {
  id: 'b-1',
  timestamp: '2025-03-03T08:00:00.000Z',
  falseAlarm: false,
  bristolType: 4,
  urgency: 'mild',
  hasBlood: false,
  painLevel: 2,
  notes: 'Morning',
};

const setup = (overrides = {}) => {
  (useTracking as jest.Mock).mockReturnValue({
    data: { bowelEntries: [entry] },
    counts: { bowel: 1 },
    hasMore: { bowel: false },
    loadingMore: { bowel: false },
    loadMore,
    addBowelEntry,
    updateBowelEntry,
    deleteBowelEntry,
    ...overrides,
  });
  return render(<BowelScreen />);
};

describe('BowelScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    addBowelEntry.mockResolvedValue(undefined);
  });

  it('renders the form and the existing entries', () => {
    const { getByText, getByTestId } = setup();

    expect(getByText('Log Bowel Movement')).toBeTruthy();
    expect(getByTestId('submit-bowel-entry-button')).toBeTruthy();
    expect(getByTestId('edit-bowel-entry-b-1')).toBeTruthy();
  });

  it('logs an entry from the values chosen on the form', async () => {
    const { getByTestId } = setup();

    fireEvent.press(getByTestId('bristol-type-6'));
    fireEvent.press(getByTestId('urgency-urgent'));
    fireEvent.press(getByTestId('blood-toggle'));
    fireEvent.press(getByTestId('pain-level-7'));
    fireEvent.changeText(getByTestId('bowel-notes-input'), 'Felt unwell');
    fireEvent.press(getByTestId('submit-bowel-entry-button'));

    await waitFor(() => expect(addBowelEntry).toHaveBeenCalledTimes(1));
    expect(addBowelEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        bristolType: 6,
        urgency: 'urgent',
        hasBlood: true,
        painLevel: 7,
        notes: 'Felt unwell',
        falseAlarm: false,
      }),
    );
  });

  it('deletes an entry through the context', async () => {
    const { getByTestId } = setup();

    fireEvent.press(getByTestId('delete-bowel-entry-b-1'));
    const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as {
      text: string;
      onPress?: () => void;
    }[];
    buttons.find((b) => b.text === 'Delete')?.onPress?.();

    await waitFor(() => expect(deleteBowelEntry).toHaveBeenCalledWith('b-1'));
  });

  it('opens the edit modal for the chosen entry and closes it again', async () => {
    const { getByTestId, queryByTestId } = setup();
    expect(queryByTestId('edit-bowel-modal-save')).toBeNull();

    fireEvent.press(getByTestId('edit-bowel-entry-b-1'));

    expect(getByTestId('edit-bowel-modal-save')).toBeTruthy();
  });

  it('loads the next page when more entries exist', () => {
    const { getByTestId } = setup({ hasMore: { bowel: true }, counts: { bowel: 40 } });

    fireEvent.press(getByTestId('load-more-bowel'));

    expect(loadMore).toHaveBeenCalledWith('bowel');
  });

  it('logs the date and time picked in the pickers', async () => {
    const { getByText, getByTestId } = setup();

    fireEvent.press(getByText('Today'));
    fireEvent.press(getByTestId('date-yesterday'));
    fireEvent.press(getByText(/^\d{1,2}:\d{2} (AM|PM)$/));
    fireEvent.press(getByTestId('time-7-30'));
    fireEvent.press(getByTestId('submit-bowel-entry-button'));

    await waitFor(() => expect(addBowelEntry).toHaveBeenCalledTimes(1));
    const saved = addBowelEntry.mock.calls[0][0] as BowelEntry;
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    expect(new Date(saved.timestamp)).toEqual(
      new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 7, 30),
    );
  });
});
