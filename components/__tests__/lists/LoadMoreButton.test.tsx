import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import LoadMoreButton from '@/components/LoadMoreButton';

describe('LoadMoreButton', () => {
  it('calls onPress when tapped', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(<LoadMoreButton onPress={onPress} testID="more" />);

    fireEvent.press(getByTestId('more'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows its label while idle', () => {
    expect(render(<LoadMoreButton onPress={jest.fn()} />).getByText('Load more')).toBeTruthy();
  });

  it('replaces the label with a spinner and ignores taps while loading', () => {
    const onPress = jest.fn();
    const { getByTestId, queryByText } = render(
      <LoadMoreButton loading onPress={onPress} testID="more" />,
    );

    fireEvent.press(getByTestId('more'));

    expect(queryByText('Load more')).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });
});
