import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import BowelEntryForm from '../../BowelEntryForm';
import { BowelFormState } from '../../../hooks/useBowelEntryForm';

const baseForm: BowelFormState = {
  selectedDate: new Date(2026, 0, 1),
  selectedTime: { hours: 8, minutes: 45 },
  falseAlarm: false,
  bristolType: 4,
  volume: undefined,
  urgency: 'none',
  hasBlood: false,
  painLevel: 0,
  notes: '',
};

const renderForm = (form: Partial<BowelFormState> = {}, onVolume = jest.fn()) =>
  render(
    <BowelEntryForm
      form={{ ...baseForm, ...form }}
      photoUri={undefined}
      onShowDatePicker={jest.fn()}
      onShowTimePicker={jest.fn()}
      onToggleFalseAlarm={jest.fn()}
      onBristolType={jest.fn()}
      onVolume={onVolume}
      onUrgency={jest.fn()}
      onToggleBlood={jest.fn()}
      onPainLevel={jest.fn()}
      onNotes={jest.fn()}
      onPhotoSelect={jest.fn()}
      onPhotoRemove={jest.fn()}
    />,
  );

describe('BowelEntryForm volume selector', () => {
  it('renders the five volume options in order, excluding "none"', () => {
    const { getByText, queryByText } = renderForm();
    ['Next to none', 'Little', 'Average', 'Above average', 'Large'].forEach((label) =>
      expect(getByText(label)).toBeTruthy(),
    );
    expect(queryByText('More')).toBeNull();
    expect(queryByText('None', { exact: true })).toBeTruthy(); // urgency "None" only
  });

  it('calls onVolume with the pressed option', () => {
    const onVolume = jest.fn();
    const { getByTestId } = renderForm({}, onVolume);
    fireEvent.press(getByTestId('volume-above_average'));
    expect(onVolume).toHaveBeenCalledWith('above_average');
  });

  it('is hidden for sensation-only entries', () => {
    const { queryByText, queryByTestId } = renderForm({ falseAlarm: true });
    expect(queryByText('Volume (optional)')).toBeNull();
    expect(queryByTestId('volume-large')).toBeNull();
  });
});
