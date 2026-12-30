import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import LoadErrorBanner from '@/components/LoadErrorBanner';
import { renderWithTracking } from '@/test-utils/renderWithTracking';
import { fetchFoodEntries } from '@/lib/trackingService';

const mockFetchFood = fetchFoodEntries as jest.Mock;

const renderBanner = () => renderWithTracking(<LoadErrorBanner />);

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
    const { queryByTestId } = await renderBanner();
    await waitFor(() => expect(mockFetchFood).toHaveBeenCalled());
    expect(queryByTestId('load-error-banner')).toBeNull();
  });

  it('shows the failure and a retry that reloads', async () => {
    mockFetchFood.mockRejectedValueOnce(new Error('offline'));
    const { findByText, getByTestId, queryByTestId } = await renderBanner();

    expect(await findByText('Could not load your data: offline')).toBeTruthy();

    fireEvent.press(getByTestId('load-error-retry'));

    await waitFor(() => expect(queryByTestId('load-error-banner')).toBeNull());
    expect(mockFetchFood).toHaveBeenCalledTimes(2);
  });
});
