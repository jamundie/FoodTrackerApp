/**
 * Tests for FoodSearchInput component.
 * Verifies search triggering, result rendering, selection, and error states.
 */

import React, { useState } from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import FoodSearchInput from '@/components/FoodSearchInput';
import * as offService from '@/lib/openFoodFactsService';

jest.mock('@/lib/openFoodFactsService');
const mockSearch = offService.searchFoodByName as jest.Mock;

const mockResult: offService.FoodSearchResult = {
  productName: 'Whole Milk',
  brand: 'Generic',
  thumbnailUrl: undefined,
  nutritionData: {
    caloriesPer100g: 61,
    proteinPer100g: 3.2,
    carbsPer100g: 4.8,
    fatPer100g: 3.3,
  },
};

const PLACEHOLDER = 'Search ingredient or product…';

function Harness({
  initial = '',
  onSelectResult = jest.fn(),
  onChangeText,
}: {
  initial?: string;
  onSelectResult?: (r: offService.FoodSearchResult) => void;
  onChangeText?: (t: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <FoodSearchInput
      value={value}
      onChangeText={(t) => {
        onChangeText?.(t);
        setValue(t);
      }}
      onSelectResult={onSelectResult}
    />
  );
}

async function typeAndSettle(api: ReturnType<typeof render>, text: string) {
  const input = api.getByPlaceholderText(PLACEHOLDER);
  fireEvent(input, 'focus');
  fireEvent.changeText(input, text);
  await act(async () => {
    jest.advanceTimersByTime(400);
  });
  return input;
}

beforeEach(() => {
  mockSearch.mockReset();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('FoodSearchInput', () => {
  it('renders a text input', () => {
    const { getByPlaceholderText } = render(<Harness />);
    expect(getByPlaceholderText(PLACEHOLDER)).toBeTruthy();
  });

  it('does not search when value is shorter than 2 chars', async () => {
    await typeAndSettle(render(<Harness />), 'a');
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('does not search for a prefilled value the user has not edited', async () => {
    render(<Harness initial="milk" />);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('fires search after debounce when user types >= 2 chars', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    await typeAndSettle(render(<Harness />), 'mi');
    expect(mockSearch).toHaveBeenCalledWith('mi');
  });

  it('shows search results while the input is focused', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const api = render(<Harness />);
    await typeAndSettle(api, 'milk');
    expect(await api.findByText('Whole Milk')).toBeTruthy();
  });

  it('calls onSelectResult and onChangeText when a result is tapped, then closes the list', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const onSelectResult = jest.fn();
    const onChangeText = jest.fn();
    const api = render(<Harness onSelectResult={onSelectResult} onChangeText={onChangeText} />);
    await typeAndSettle(api, 'milk');

    fireEvent.press(await api.findByText('Whole Milk'));

    expect(onChangeText).toHaveBeenCalledWith('Whole Milk');
    expect(onSelectResult).toHaveBeenCalledWith(mockResult);
    expect(api.queryByText('Suggestions')).toBeNull();
  });

  it('closes the suggestions without selecting when Close is pressed', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const onSelectResult = jest.fn();
    const api = render(<Harness onSelectResult={onSelectResult} />);
    await typeAndSettle(api, 'milk');

    fireEvent.press(await api.findByTestId('food-search-dismiss'));

    expect(api.queryByText('Whole Milk')).toBeNull();
    expect(onSelectResult).not.toHaveBeenCalled();
    expect(api.getByPlaceholderText(PLACEHOLDER).props.value).toBe('milk');
  });

  it('closes the suggestions when the input loses focus', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const api = render(<Harness />);
    const input = await typeAndSettle(api, 'milk');
    expect(await api.findByText('Whole Milk')).toBeTruthy();

    fireEvent(input, 'blur');
    act(() => {
      jest.advanceTimersByTime(200);
    });

    expect(api.queryByText('Whole Milk')).toBeNull();
  });

  it('keeps the suggestions open when a result is pressed while the input blurs', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const onSelectResult = jest.fn();
    const api = render(<Harness onSelectResult={onSelectResult} />);
    const input = await typeAndSettle(api, 'milk');
    const row = await api.findByText('Whole Milk');

    fireEvent(row, 'pressIn');
    fireEvent(input, 'blur');
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(api.queryByText('Whole Milk')).toBeTruthy();

    fireEvent.press(row);
    expect(onSelectResult).toHaveBeenCalledWith(mockResult);
  });

  it('does not search after the input is dismissed before the debounce elapses', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const api = render(<Harness />);
    const input = api.getByPlaceholderText(PLACEHOLDER);
    fireEvent.changeText(input, 'milk');
    fireEvent(input, 'blur');
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('shows an error message when the search fails', async () => {
    mockSearch.mockRejectedValue(new Error('Network error'));
    const api = render(<Harness />);
    await typeAndSettle(api, 'milk');
    expect(await api.findByText(/Could not reach Open Food Facts/i)).toBeTruthy();
  });

  it('shows kcal/100g in result metadata', async () => {
    mockSearch.mockResolvedValue([mockResult]);
    const api = render(<Harness />);
    await typeAndSettle(api, 'milk');
    expect(await api.findByText(/61 kcal\/100g/)).toBeTruthy();
  });
});
