import React from 'react';
import { render } from '@testing-library/react-native';
import DailySummaryCard from '@/components/DailySummaryCard';
import { useTracking } from '@/hooks/TrackingContext';
import type { FoodEntry, UserProfile } from '@/types/tracking';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));

const NOW = new Date(2025, 5, 15, 14, 0, 0);

const meal = (
  id: string,
  at: Date,
  macros: Partial<FoodEntry> = {
    totalCalories: 500,
    totalProtein: 30,
    totalCarbs: 50,
    totalFat: 20,
  },
): FoodEntry => ({
  id,
  mealName: id,
  category: 'Lunch',
  timestamp: at.toISOString(),
  ingredients: [],
  ...macros,
});

const setup = (foodEntries: FoodEntry[], profile: Partial<UserProfile> = {}) => {
  (useTracking as jest.Mock).mockReturnValue({
    data: { foodEntries },
    userProfile: { displayName: '', defaultVolumePresetId: 'glass', ...profile },
  });
  return render(<DailySummaryCard />);
};

describe('DailySummaryCard', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });
  afterEach(() => jest.useRealTimers());

  it('renders nothing with no entries today and no calorie goal', () => {
    const { toJSON } = setup([meal('old', new Date(2025, 5, 14, 12))]);

    expect(toJSON()).toBeNull();
  });

  it('totals only meals logged today', () => {
    const { getByText, queryByText } = setup([
      meal('breakfast', new Date(2025, 5, 15, 8)),
      meal('lunch', new Date(2025, 5, 15, 12), { totalCalories: 250, totalProtein: 10 }),
      meal('yesterday', new Date(2025, 5, 14, 20), { totalCalories: 9000 }),
    ]);

    expect(getByText('750')).toBeTruthy();
    expect(getByText('2 meals logged today')).toBeTruthy();
    expect(queryByText('9750')).toBeNull();
  });

  it('uses the singular for one meal', () => {
    expect(
      setup([meal('only', new Date(2025, 5, 15, 8))]).getByText('1 meal logged today'),
    ).toBeTruthy();
  });

  it('shows macro totals in grams with no goal suffix when no goals are set', () => {
    const { getByText } = setup([meal('a', new Date(2025, 5, 15, 8))]);

    expect(getByText('30g')).toBeTruthy();
    expect(getByText('50g')).toBeTruthy();
    expect(getByText('20g')).toBeTruthy();
  });

  it('shows the remaining calories and macro goals', () => {
    const { getByText } = setup([meal('a', new Date(2025, 5, 15, 8))], {
      dailyCalorieGoal: 2000,
      dailyProteinGoal: 120,
    });

    expect(getByText(/1500 remaining/)).toBeTruthy();
    expect(getByText('30g / 120g')).toBeTruthy();
  });

  it('never shows negative remaining calories once the goal is passed', () => {
    const { getByText } = setup([meal('a', new Date(2025, 5, 15, 8))], { dailyCalorieGoal: 300 });

    expect(getByText(/ 0 remaining/)).toBeTruthy();
  });

  it('still shows the card with a goal but nothing logged yet', () => {
    const { getByText, queryByText } = setup([], { dailyCalorieGoal: 2000 });

    expect(getByText('Today')).toBeTruthy();
    expect(getByText(/2000 remaining/)).toBeTruthy();
    expect(queryByText(/meals? logged today/)).toBeNull();
  });

  it('treats entries without macro values as zero rather than NaN', () => {
    const { getByText, queryByText } = setup([meal('bare', new Date(2025, 5, 15, 8), {})]);

    expect(getByText('1 meal logged today')).toBeTruthy();
    expect(queryByText(/NaN/)).toBeNull();
  });
});
