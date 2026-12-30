import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, within } from '@testing-library/react-native';
import BowelEntriesList from '@/components/BowelEntriesList';
import { BowelEntry } from '@/types/tracking';

const entry = (overrides: Partial<BowelEntry> = {}): BowelEntry => ({
  id: '1',
  timestamp: '2026-01-01T08:45:00.000Z',
  falseAlarm: false,
  bristolType: 4,
  urgency: 'mild',
  hasBlood: false,
  painLevel: 0,
  ...overrides,
});

describe('BowelEntriesList', () => {
  it('shows the volume label when recorded', () => {
    const { getByText } = render(<BowelEntriesList bowelEntries={[entry({ volume: 'large' })]} />);
    expect(getByText(/Volume: Large\s+•\s+Urgency: Mild/)).toBeTruthy();
  });

  it('omits volume when not recorded', () => {
    const { getByText, queryByText } = render(<BowelEntriesList bowelEntries={[entry()]} />);
    expect(getByText('Urgency: Mild')).toBeTruthy();
    expect(queryByText(/Volume/)).toBeNull();
  });

  it('shows no edit or delete buttons unless handlers are provided', () => {
    const { queryByTestId } = render(<BowelEntriesList bowelEntries={[entry()]} />);
    expect(queryByTestId('edit-bowel-entry-1')).toBeNull();
    expect(queryByTestId('delete-bowel-entry-1')).toBeNull();
  });

  it('places edit and delete in the title row and calls onEditEntry with the entry', () => {
    const onEdit = jest.fn();
    const e = entry({ id: '1' });
    const { getByTestId } = render(
      <BowelEntriesList bowelEntries={[e]} onEditEntry={onEdit} onDeleteEntry={jest.fn()} />,
    );
    const header = within(getByTestId('bowel-entry-header-1'));
    expect(header.getByTestId('delete-bowel-entry-1')).toBeTruthy();

    fireEvent.press(header.getByTestId('edit-bowel-entry-1'));
    expect(onEdit).toHaveBeenCalledWith(e);
  });

  describe('delete', () => {
    let alertSpy: jest.SpyInstance;
    beforeEach(() => {
      alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    });
    afterEach(() => alertSpy.mockRestore());

    const confirmDelete = async () => {
      const buttons = alertSpy.mock.calls[0][2] as {
        text: string;
        onPress?: () => Promise<void>;
      }[];
      await buttons.find((b) => b.text === 'Delete')!.onPress!();
    };

    it('asks for confirmation and does not delete until confirmed', () => {
      const onDelete = jest.fn();
      const { getByTestId } = render(
        <BowelEntriesList bowelEntries={[entry()]} onDeleteEntry={onDelete} />,
      );
      fireEvent.press(getByTestId('delete-bowel-entry-1'));

      expect(alertSpy).toHaveBeenCalledWith('Delete Entry', expect.any(String), expect.any(Array));
      expect(onDelete).not.toHaveBeenCalled();
    });

    it('deletes the entry once confirmed', async () => {
      const onDelete = jest.fn().mockResolvedValue(undefined);
      const { getByTestId } = render(
        <BowelEntriesList bowelEntries={[entry()]} onDeleteEntry={onDelete} />,
      );
      fireEvent.press(getByTestId('delete-bowel-entry-1'));
      await confirmDelete();

      expect(onDelete).toHaveBeenCalledWith('1');
      expect(alertSpy).toHaveBeenCalledTimes(1);
    });

    it('alerts when the delete fails', async () => {
      const onDelete = jest.fn().mockRejectedValue(new Error('denied'));
      const { getByTestId } = render(
        <BowelEntriesList bowelEntries={[entry()]} onDeleteEntry={onDelete} />,
      );
      fireEvent.press(getByTestId('delete-bowel-entry-1'));
      await confirmDelete();

      expect(alertSpy).toHaveBeenLastCalledWith(
        'Error',
        'Failed to delete entry. Please try again.',
      );
    });
  });
});
