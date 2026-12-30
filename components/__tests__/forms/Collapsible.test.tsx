import React from 'react';
import { Text } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { Collapsible } from '@/components/Collapsible';

describe('Collapsible', () => {
  const setup = () =>
    render(
      <Collapsible title="Details">
        <Text>Hidden content</Text>
      </Collapsible>,
    );

  it('starts closed, showing only the title', () => {
    const { getByText, queryByText } = setup();

    expect(getByText('Details')).toBeTruthy();
    expect(queryByText('Hidden content')).toBeNull();
  });

  it('opens and closes when the title is pressed', () => {
    const { getByText, queryByText } = setup();

    fireEvent.press(getByText('Details'));
    expect(getByText('Hidden content')).toBeTruthy();

    fireEvent.press(getByText('Details'));
    expect(queryByText('Hidden content')).toBeNull();
  });

  it('switches the chevron to match the state', () => {
    const { getByText, getAllByTestId } = setup();
    expect(getAllByTestId('mocked-icon')[0].props.name).toBe('chevron-forward-outline');

    fireEvent.press(getByText('Details'));

    expect(getAllByTestId('mocked-icon')[0].props.name).toBe('chevron-down');
  });
});
