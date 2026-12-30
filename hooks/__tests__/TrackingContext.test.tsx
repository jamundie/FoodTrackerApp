import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { View, TouchableOpacity, Text } from 'react-native';
import {
  TrackingProvider,
  useTracking,
  PAGE_SIZE,
  INITIAL_LOAD_DAYS,
} from '@/hooks/TrackingContext';
import {
  fetchFoodEntries,
  fetchEntryCounts,
  uploadPhoto,
  deletePhoto,
  updateFoodEntry as svcUpdateFoodEntry,
} from '@/lib/trackingService';
import { FoodEntry, WaterEntry, UserProfile } from '@/types/tracking';

// ── Mock AuthContext — overrides global jest.setup.ts mock for this test file ──
// (keeps a user so addFoodEntry / addWaterEntry don't bail out early)
jest.mock('@/hooks/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'test-user-id', email: 'test@example.com' } }),
}));

// ── Test components ───────────────────────────────────────────

const TestTrackingComponent = () => {
  const { data, loading, addFoodEntry, addWaterEntry } = useTracking();

  const mockFoodEntry: FoodEntry = {
    id: '1',
    mealName: 'Test Meal',
    category: 'Lunch',
    timestamp: '2025-08-04T12:00:00.000Z',
    ingredients: [],
  };

  const mockWaterEntry: WaterEntry = {
    id: '1',
    entryName: 'Test Water Entry',
    timestamp: '2025-08-04T14:00:00.000Z',
    ingredients: [],
    volumePresetId: 'glass',
    volumeMl: 250,
    totalVolume: 250,
  };

  return (
    <View>
      <Text testID="loading">{loading ? 'loading' : 'ready'}</Text>
      <Text testID="food-entries-count">{data.foodEntries.length}</Text>
      <Text testID="water-entries-count">{data.waterEntries.length}</Text>
      <TouchableOpacity onPress={() => addFoodEntry(mockFoodEntry)} testID="add-food-entry-button">
        <Text>Add Food Entry</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => addWaterEntry(mockWaterEntry)}
        testID="add-water-entry-button"
      >
        <Text>Add Water Entry</Text>
      </TouchableOpacity>
    </View>
  );
};

const TestProfileComponent = () => {
  const { userProfile, updateUserProfile } = useTracking();

  const updatedProfile: UserProfile = {
    displayName: 'Alice',
    age: 28,
    defaultVolumePresetId: 'pint',
  };

  return (
    <View>
      <Text testID="display-name">{userProfile.displayName}</Text>
      <Text testID="default-preset">{userProfile.defaultVolumePresetId}</Text>
      <TouchableOpacity
        onPress={() => updateUserProfile(updatedProfile)}
        testID="update-profile-button"
      >
        <Text>Update Profile</Text>
      </TouchableOpacity>
    </View>
  );
};

// ── Tests ─────────────────────────────────────────────────────

describe('TrackingContext', () => {
  it('provides initial empty state when no user is signed in', () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestTrackingComponent />
      </TrackingProvider>,
    );

    expect(getByTestId('food-entries-count').props.children).toBe(0);
    expect(getByTestId('water-entries-count').props.children).toBe(0);
  });

  it('adds food entries optimistically', async () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestTrackingComponent />
      </TrackingProvider>,
    );

    // Wait for initial load to settle before interacting
    await waitFor(() => expect(getByTestId('loading').props.children).toBe('ready'));

    fireEvent.press(getByTestId('add-food-entry-button'));
    await waitFor(() => expect(getByTestId('food-entries-count').props.children).toBe(1));

    fireEvent.press(getByTestId('add-food-entry-button'));
    await waitFor(() => expect(getByTestId('food-entries-count').props.children).toBe(2));
  });

  it('adds water entries optimistically', async () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestTrackingComponent />
      </TrackingProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').props.children).toBe('ready'));

    fireEvent.press(getByTestId('add-water-entry-button'));
    await waitFor(() => expect(getByTestId('water-entries-count').props.children).toBe(1));

    fireEvent.press(getByTestId('add-water-entry-button'));
    await waitFor(() => expect(getByTestId('water-entries-count').props.children).toBe(2));
  });

  it('throws error when used outside provider', () => {
    const originalError = console.error;
    console.error = jest.fn();

    const TestComponentWithoutProvider = () => {
      try {
        useTracking();
        return <Text>Should not render</Text>;
      } catch (error) {
        return <Text testID="error">{(error as Error).message}</Text>;
      }
    };

    const { getByTestId } = render(<TestComponentWithoutProvider />);
    expect(getByTestId('error').props.children).toBe(
      'useTracking must be used within a TrackingProvider',
    );

    console.error = originalError;
  });

  it('preserves existing data when adding multiple entry types', async () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestTrackingComponent />
      </TrackingProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').props.children).toBe('ready'));

    fireEvent.press(getByTestId('add-food-entry-button'));
    await waitFor(() => expect(getByTestId('food-entries-count').props.children).toBe(1));

    fireEvent.press(getByTestId('add-water-entry-button'));
    await waitFor(() => expect(getByTestId('water-entries-count').props.children).toBe(1));

    expect(getByTestId('food-entries-count').props.children).toBe(1);
  });
});

describe('TrackingContext — userProfile', () => {
  it('provides default userProfile', () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestProfileComponent />
      </TrackingProvider>,
    );

    expect(getByTestId('display-name').props.children).toBe('');
    expect(getByTestId('default-preset').props.children).toBe('glass');
  });

  it('updates userProfile via updateUserProfile', async () => {
    const { getByTestId } = render(
      <TrackingProvider>
        <TestProfileComponent />
      </TrackingProvider>,
    );

    fireEvent.press(getByTestId('update-profile-button'));

    await waitFor(() => expect(getByTestId('display-name').props.children).toBe('Alice'));
    expect(getByTestId('default-preset').props.children).toBe('pint');
  });

  describe('windowed loading', () => {
    const mockFetchFood = fetchFoodEntries as jest.Mock;
    const mockFetchCounts = fetchEntryCounts as jest.Mock;

    const food = (id: string, timestamp: string): FoodEntry => ({
      id,
      mealName: id,
      category: 'Lunch',
      timestamp,
      ingredients: [],
    });

    const LoadMoreComponent = () => {
      const { data, counts, hasMore, loadMore, loading } = useTracking();
      return (
        <View>
          <Text testID="loading">{loading ? 'loading' : 'ready'}</Text>
          <Text testID="loaded">{data.foodEntries.map((e) => e.id).join(',')}</Text>
          <Text testID="count">{counts.food}</Text>
          <Text testID="has-more">{String(hasMore.food)}</Text>
          <TouchableOpacity onPress={() => loadMore('food')} testID="load-more">
            <Text>more</Text>
          </TouchableOpacity>
        </View>
      );
    };

    const renderProvider = async () => {
      const utils = render(
        <TrackingProvider>
          <LoadMoreComponent />
        </TrackingProvider>,
      );
      await waitFor(() => expect(utils.getByTestId('loading').props.children).toBe('ready'));
      return utils;
    };

    afterEach(() => {
      mockFetchFood.mockReset().mockResolvedValue([]);
      mockFetchCounts.mockReset().mockResolvedValue({ food: 0, water: 0, bowel: 0 });
    });

    it('limits the initial fetch to the lookback window', async () => {
      await renderProvider();

      const [userId, options] = mockFetchFood.mock.calls[0];
      expect(userId).toBe('test-user-id');
      const daysBack = (Date.now() - new Date(options.since).getTime()) / 86_400_000;
      expect(daysBack).toBeGreaterThanOrEqual(INITIAL_LOAD_DAYS);
      expect(daysBack).toBeLessThan(INITIAL_LOAD_DAYS + 1);
      expect(options.limit).toBeUndefined();
    });

    it('reports total counts and hasMore from the count query', async () => {
      mockFetchFood.mockResolvedValueOnce([food('a', '2025-08-04T12:00:00.000Z')]);
      mockFetchCounts.mockResolvedValueOnce({ food: 45, water: 0, bowel: 0 });
      const { getByTestId } = await renderProvider();

      expect(getByTestId('count').props.children).toBe(45);
      expect(getByTestId('has-more').props.children).toBe('true');
    });

    it('appends the next page of older entries and stops when everything is loaded', async () => {
      mockFetchFood.mockResolvedValueOnce([food('new', '2025-08-04T12:00:00.000Z')]);
      mockFetchCounts.mockResolvedValueOnce({ food: 3, water: 0, bowel: 0 });
      const { getByTestId } = await renderProvider();

      mockFetchFood.mockResolvedValueOnce([
        food('old1', '2025-06-01T12:00:00.000Z'),
        food('old2', '2025-05-01T12:00:00.000Z'),
      ]);
      fireEvent.press(getByTestId('load-more'));

      await waitFor(() => expect(getByTestId('loaded').props.children).toBe('new,old1,old2'));
      expect(getByTestId('has-more').props.children).toBe('false');
      const [, pageOptions] = mockFetchFood.mock.calls[1];
      expect(pageOptions.limit).toBe(PAGE_SIZE);
      expect(pageOptions.until).toBe(mockFetchFood.mock.calls[0][1].since);
    });

    it('does not duplicate entries returned again at the cursor boundary', async () => {
      mockFetchFood.mockResolvedValueOnce([food('a', '2025-08-04T12:00:00.000Z')]);
      mockFetchCounts.mockResolvedValueOnce({ food: 3, water: 0, bowel: 0 });
      const { getByTestId } = await renderProvider();

      mockFetchFood.mockResolvedValueOnce([
        food('b', '2025-06-01T12:00:00.000Z'),
        food('c', '2025-05-01T12:00:00.000Z'),
      ]);
      fireEvent.press(getByTestId('load-more'));
      await waitFor(() => expect(getByTestId('loaded').props.children).toBe('a,b,c'));

      mockFetchFood.mockResolvedValueOnce([
        food('c', '2025-05-01T12:00:00.000Z'),
        food('d', '2025-04-01T12:00:00.000Z'),
      ]);
      fireEvent.press(getByTestId('load-more'));
      await waitFor(() => expect(getByTestId('loaded').props.children).toBe('a,b,c,d'));

      const [, secondPage] = mockFetchFood.mock.calls[2];
      expect(secondPage.until).toBe('2025-05-01T12:00:00.000Z');
      expect(secondPage.limit).toBe(PAGE_SIZE + 1);
    });

    it('increments the total when an entry is added', async () => {
      mockFetchCounts.mockResolvedValueOnce({ food: 10, water: 0, bowel: 0 });
      const { getByTestId } = render(
        <TrackingProvider>
          <TestTrackingComponent />
          <LoadMoreComponent />
        </TrackingProvider>,
      );
      await waitFor(() => expect(getByTestId('count').props.children).toBe(10));

      fireEvent.press(getByTestId('add-food-entry-button'));
      await waitFor(() => expect(getByTestId('count').props.children).toBe(11));
    });
  });
});

describe('TrackingContext — editing photos', () => {
  const mockFetchFood = fetchFoodEntries as jest.Mock;
  const mockUpload = uploadPhoto as jest.Mock;
  const mockDelete = deletePhoto as jest.Mock;
  const mockUpdate = svcUpdateFoodEntry as jest.Mock;

  const stored: FoodEntry = {
    id: 'e1',
    mealName: 'Lunch',
    category: 'Lunch',
    timestamp: new Date().toISOString(),
    ingredients: [],
    photoUri: 'test-user-id/e1.enc',
  };

  let update: (entry: FoodEntry) => Promise<void>;
  let photoOf: () => string | undefined;

  const Probe = () => {
    const { data, loading, updateFoodEntry } = useTracking();
    update = updateFoodEntry;
    photoOf = () => data.foodEntries[0]?.photoUri;
    return (
      <Text testID="loading">
        {loading ? 'loading' : data.foodEntries.length ? 'ready' : 'empty'}
      </Text>
    );
  };

  const renderLoaded = async () => {
    mockFetchFood.mockResolvedValueOnce([stored]);
    const utils = render(
      <TrackingProvider>
        <Probe />
      </TrackingProvider>,
    );
    await waitFor(() => expect(utils.getByTestId('loading').props.children).toBe('ready'));
  };

  beforeEach(() => {
    mockUpload.mockReset().mockResolvedValue('test-user-id/e1.enc');
    mockDelete.mockReset().mockResolvedValue(undefined);
    mockUpdate.mockReset().mockResolvedValue(undefined);
  });

  it('uploads a newly picked local photo and persists the storage path', async () => {
    await renderLoaded();

    await act(() => update({ ...stored, photoUri: 'file:///new.jpg' }));

    expect(mockUpload).toHaveBeenCalledWith('test-user-id', 'e1', 'file:///new.jpg');
    expect(mockUpdate).toHaveBeenCalledWith(
      'test-user-id',
      expect.objectContaining({ photoUri: 'test-user-id/e1.enc' }),
    );
    expect(photoOf()).toBe('test-user-id/e1.enc');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('removes the stored photo when it is cleared', async () => {
    await renderLoaded();

    await act(() => update({ ...stored, photoUri: undefined }));

    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockDelete).toHaveBeenCalledWith('test-user-id/e1.enc');
    expect(photoOf()).toBeUndefined();
  });

  it('leaves the photo alone when it is unchanged', async () => {
    await renderLoaded();

    await act(() => update({ ...stored, mealName: 'Renamed' }));

    expect(mockUpload).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('does not save when the photo upload fails', async () => {
    await renderLoaded();
    mockUpload.mockResolvedValueOnce(null);

    await expect(act(() => update({ ...stored, photoUri: 'file:///new.jpg' }))).rejects.toThrow(
      'Photo upload failed',
    );

    expect(mockUpdate).not.toHaveBeenCalled();
    expect(photoOf()).toBe('test-user-id/e1.enc');
  });
});

describe('TrackingContext — load errors', () => {
  const mockFetchFood = fetchFoodEntries as jest.Mock;
  const mockFetchCounts = fetchEntryCounts as jest.Mock;

  const Probe = () => {
    const { data, loading, loadError, retryLoad, hasMore, loadMore } = useTracking();
    return (
      <View>
        <Text testID="status">{loading ? 'loading' : 'ready'}</Text>
        <Text testID="error">{loadError ?? 'none'}</Text>
        <Text testID="food-count">{data.foodEntries.length}</Text>
        <Text testID="has-more">{String(hasMore.food)}</Text>
        <TouchableOpacity onPress={retryLoad} testID="retry">
          <Text>retry</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => loadMore('food')} testID="load-more">
          <Text>more</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderProbe = () =>
    render(
      <TrackingProvider>
        <Probe />
      </TrackingProvider>,
    );

  const stored: FoodEntry = {
    id: 'e1',
    mealName: 'Lunch',
    category: 'Lunch',
    timestamp: new Date().toISOString(),
    ingredients: [],
  };

  let consoleError: jest.SpyInstance;
  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    consoleError.mockRestore();
    mockFetchFood.mockReset().mockResolvedValue([]);
    mockFetchCounts.mockReset().mockResolvedValue({ food: 0, water: 0, bowel: 0 });
  });

  it('surfaces a failed initial load as an error rather than an empty list', async () => {
    mockFetchFood.mockRejectedValueOnce(new Error('fetchFoodEntries failed: denied'));
    const { getByTestId } = renderProbe();

    await waitFor(() => expect(getByTestId('status').props.children).toBe('ready'));
    expect(getByTestId('error').props.children).toBe('fetchFoodEntries failed: denied');
  });

  it('reloads on retry and clears the error', async () => {
    mockFetchFood.mockRejectedValueOnce(new Error('offline'));
    const { getByTestId } = renderProbe();
    await waitFor(() => expect(getByTestId('error').props.children).toBe('offline'));

    mockFetchFood.mockResolvedValueOnce([stored]);
    fireEvent.press(getByTestId('retry'));

    await waitFor(() => expect(getByTestId('food-count').props.children).toBe(1));
    expect(getByTestId('error').props.children).toBe('none');
  });

  it('keeps loaded entries and reports an error when "Load more" fails', async () => {
    mockFetchFood.mockResolvedValueOnce([stored]);
    mockFetchCounts.mockResolvedValueOnce({ food: 5, water: 0, bowel: 0 });
    const { getByTestId } = renderProbe();
    await waitFor(() => expect(getByTestId('food-count').props.children).toBe(1));

    mockFetchFood.mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(getByTestId('load-more'));

    await waitFor(() => expect(getByTestId('error').props.children).toBe('offline'));
    expect(getByTestId('food-count').props.children).toBe(1);
    expect(getByTestId('has-more').props.children).toBe('true');
  });
});
