import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import EditBowelEntryModal from '@/components/EditBowelEntryModal';
import { renderWithTracking } from '@/test-utils/renderWithTracking';
import { updateBowelEntry } from '@/lib/trackingService';
import { BowelEntry } from '@/types/tracking';

const mockEntry: BowelEntry = {
  id: 'bowel-1',
  timestamp: '2025-08-04T08:00:00.000Z',
  falseAlarm: false,
  bristolType: 5,
  urgency: 'moderate',
  hasBlood: false,
  painLevel: 3,
  notes: 'after coffee',
};

const renderModal = (onClose = jest.fn(), visible = true) =>
  renderWithTracking(<EditBowelEntryModal entry={mockEntry} visible={visible} onClose={onClose} />);

describe('EditBowelEntryModal', () => {
  afterEach(() => (updateBowelEntry as jest.Mock).mockClear());

  it('renders pre-filled with the entry notes when visible', async () => {
    const { getByDisplayValue, getByText } = await renderModal();
    expect(getByDisplayValue('after coffee')).toBeTruthy();
    expect(getByText('Edit Bowel Entry')).toBeTruthy();
  });

  it('does not render content when not visible', async () => {
    const { queryByText } = await renderModal(jest.fn(), false);
    expect(queryByText('Edit Bowel Entry')).toBeNull();
  });

  it('closes without saving on Cancel', async () => {
    const onClose = jest.fn();
    const { getByTestId } = await renderModal(onClose);
    fireEvent.press(getByTestId('edit-bowel-modal-cancel'));
    expect(onClose).toHaveBeenCalled();
    expect(updateBowelEntry).not.toHaveBeenCalled();
  });

  it('saves the edited entry through the context and closes', async () => {
    const onClose = jest.fn();
    const { getByTestId, getByDisplayValue } = await renderModal(onClose);
    fireEvent.changeText(getByDisplayValue('after coffee'), 'after tea');
    fireEvent.press(getByTestId('edit-bowel-modal-save'));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateBowelEntry).toHaveBeenCalledWith(
      'test-user-id',
      expect.objectContaining({ id: 'bowel-1', notes: 'after tea', bristolType: 5 }),
    );
  });
});
