import React from 'react';
import EditWaterEntryModal from '@/components/EditWaterEntryModal';
import { renderWithTracking } from '@/test-utils/renderWithTracking';
import { WaterEntry } from '@/types/tracking';

const mockEntry: WaterEntry = {
  id: 'water-1',
  entryName: 'Morning Glass',
  timestamp: '2025-08-04T08:00:00.000Z',
  ingredients: [],
  volumePresetId: 'glass',
  volumeMl: 250,
  totalVolume: 250,
};

describe('EditWaterEntryModal', () => {
  it('renders with pre-filled entry name when visible', async () => {
    const { getByDisplayValue } = await renderWithTracking(
      <EditWaterEntryModal entry={mockEntry} visible={true} onClose={jest.fn()} />,
    );
    expect(getByDisplayValue('Morning Glass')).toBeTruthy();
  });

  it('does not render content when not visible', async () => {
    const { queryByText } = await renderWithTracking(
      <EditWaterEntryModal entry={mockEntry} visible={false} onClose={jest.fn()} />,
    );
    expect(queryByText('Edit Water Entry')).toBeNull();
  });
});
