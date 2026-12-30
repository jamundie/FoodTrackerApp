import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoadErrorBanner from '@/components/LoadErrorBanner';
import { TrackingProvider } from '@/hooks/TrackingContext';
import { fetchFoodEntries } from '@/lib/trackingService';

const mockFetchFood = fetchFoodEntries as jest.Mock;

const renderBanner = () =>
  render(
    <TrackingProvider>
      <LoadErrorBanner />
    </TrackingProvider>,
  );

describe('LoadErrorBanner', () => {
  let consoleError: jest.SpyInstance;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    consoleError.mockRestore();
    mockFetchFood.mockReset().mockResolvedValue([]);
  });

  it('renders nothing when the load succeeds', async () => {
    const { queryByTestId } = renderBanner();
    await waitFor(() => expect(mockFetchFood).toHaveBeenCalled());
    expect(queryByTestId('load-error-banner')).toBeNull();
  });

  it('shows the failure and a retry that reloads', async () => {
    mockFetchFood.mockRejectedValueOnce(new Error('offline'));
    const { findByText, getByTestId, queryByTestId } = renderBanner();

    expect(await findByText('Could not load your data: offline')).toBeTruthy();

    fireEvent.press(getByTestId('load-error-retry'));

    await waitFor(() => expect(queryByTestId('load-error-banner')).toBeNull());
    expect(mockFetchFood).toHaveBeenCalledTimes(2);
  });
});
