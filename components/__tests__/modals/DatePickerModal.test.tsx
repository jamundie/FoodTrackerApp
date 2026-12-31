import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import DatePickerModal from '@/components/DatePickerModal';

const mockProps = {
  visible: true,
  selectedDate: new Date('2023-08-01'),
  onDateSelect: jest.fn(),
  onClose: jest.fn(),
};

describe('DatePickerModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders correctly when visible', () => {
    const { getByText } = render(<DatePickerModal {...mockProps} />);

    expect(getByText('Select Date')).toBeTruthy();
    expect(getByText('Today')).toBeTruthy();
    expect(getByText('Yesterday')).toBeTruthy();
    expect(getByText('Close')).toBeTruthy();
  });

  it('does not render when not visible', () => {
    const { queryByText } = render(<DatePickerModal {...mockProps} visible={false} />);

    expect(queryByText('Select Date')).toBeNull();
  });

  it('calls onDateSelect when "Today" is pressed', () => {
    const { getByTestId } = render(<DatePickerModal {...mockProps} />);

    fireEvent.press(getByTestId('date-today'));

    expect(mockProps.onDateSelect).toHaveBeenCalledTimes(1);
    expect(mockProps.onDateSelect).toHaveBeenCalledWith(expect.any(Date));
  });

  it('calls onDateSelect when "Yesterday" is pressed', () => {
    const { getByTestId } = render(<DatePickerModal {...mockProps} />);

    fireEvent.press(getByTestId('date-yesterday'));

    expect(mockProps.onDateSelect).toHaveBeenCalledTimes(1);
    expect(mockProps.onDateSelect).toHaveBeenCalledWith(expect.any(Date));
  });

  it('calls onClose when close button is pressed', () => {
    const { getByText } = render(<DatePickerModal {...mockProps} />);

    fireEvent.press(getByText('Close'));

    expect(mockProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('toggles calendar visibility when calendar toggle is pressed', () => {
    const { getByTestId, getByText } = render(<DatePickerModal {...mockProps} />);

    // Initially calendar should be hidden
    expect(getByText('Or choose a specific date ▼')).toBeTruthy();

    // Press toggle to show calendar
    fireEvent.press(getByTestId('calendar-toggle-button'));

    // Calendar should now be visible
    expect(getByText('Or choose a specific date ▲')).toBeTruthy();
  });

  it('shows calendar when toggle is pressed', () => {
    const { getByTestId, queryByTestId } = render(<DatePickerModal {...mockProps} />);

    // Initially no calendar navigation should be visible
    expect(queryByTestId('calendar-prev-month')).toBeNull();

    // Press toggle to show calendar
    fireEvent.press(getByTestId('calendar-toggle-button'));

    // Calendar navigation should now be visible
    expect(getByTestId('calendar-prev-month')).toBeTruthy();
    expect(getByTestId('calendar-next-month')).toBeTruthy();
  });

  it('navigates calendar months correctly', () => {
    const utils = render(<DatePickerModal {...mockProps} />);
    const { getByTestId } = utils;

    // Show calendar first
    fireEvent.press(getByTestId('calendar-toggle-button'));

    // Test navigation buttons exist
    expect(getByTestId('calendar-prev-month')).toBeTruthy();
    expect(getByTestId('calendar-next-month')).toBeTruthy();

    const header = (container: ReturnType<typeof render>) =>
      container.getByText(/^[A-Z][a-z]+ \d{4}$/).props.children;
    const before = header(utils);
    fireEvent.press(getByTestId('calendar-prev-month'));
    const afterPrev = header(utils);
    expect(afterPrev).not.toBe(before);

    fireEvent.press(getByTestId('calendar-next-month'));
    expect(header(utils)).toBe(before);
  });

  describe('at month end', () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([
      [new Date(2026, 11, 31), ['November 2026', 'October 2026', 'September 2026']],
      [new Date(2026, 2, 31), ['February 2026', 'January 2026', 'December 2025']],
    ])('steps one month at a time from %s', (today, earlier) => {
      jest.useFakeTimers({ now: today });
      const { getByTestId, getByText } = render(<DatePickerModal {...mockProps} />);
      fireEvent.press(getByTestId('calendar-toggle-button'));

      for (const month of earlier) {
        fireEvent.press(getByTestId('calendar-prev-month'));
        expect(getByText(month)).toBeTruthy();
      }

      for (const month of [earlier[1], earlier[0]]) {
        fireEvent.press(getByTestId('calendar-next-month'));
        expect(getByText(month)).toBeTruthy();
      }
    });
  });

  it('handles calendar day selection', () => {
    const { getByTestId } = render(<DatePickerModal {...mockProps} />);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const sameMonthPastDay = new Date(yesterday.getFullYear(), yesterday.getMonth(), 1);

    fireEvent.press(getByTestId('calendar-toggle-button'));
    fireEvent.press(getByTestId(`calendar-day-${sameMonthPastDay.toISOString().split('T')[0]}`));

    expect(mockProps.onDateSelect).toHaveBeenCalledTimes(1);
    const selected = mockProps.onDateSelect.mock.calls[0][0] as Date;
    expect(selected.toDateString()).toBe(sameMonthPastDay.toDateString());
  });
});
