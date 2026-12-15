import React from 'react';
import { render } from '@testing-library/react-native';
import BowelEntriesList from '../../BowelEntriesList';
import { BowelEntry } from '../../../types/tracking';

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
});
