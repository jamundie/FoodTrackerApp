import React from 'react';
import { act, render } from '@testing-library/react-native';
import { TrackingProvider } from '@/hooks/TrackingContext';

/** Renders inside TrackingProvider and waits for its initial load() to settle, so no state update lands outside act. */
export async function renderWithTracking(ui: React.ReactElement) {
  const api = render(<TrackingProvider>{ui}</TrackingProvider>);
  await act(async () => {});
  return api;
}
