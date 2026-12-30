import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import StatsScreen from '@/app/(tabs)/stats';
import { useTracking } from '@/hooks/TrackingContext';
import { useHealthReports } from '@/hooks/useHealthReports';
import type { BowelEntry, FoodEntry, UserProfile, WaterEntry } from '@/types/tracking';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));
jest.mock('@/hooks/useHealthReports', () => ({ useHealthReports: jest.fn() }));
jest.mock('@/components/DataExportCard', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: () => <Text>export card</Text> };
});

const generateReport = jest.fn();
const today = (hours: number) => {
  const d = new Date();
  d.setHours(hours, 0, 0, 0);
  return d.toISOString();
};

const food = (id: string, calories: number, protein: number): FoodEntry => ({
  id,
  mealName: id,
  category: 'Lunch',
  timestamp: today(12),
  ingredients: [],
  totalCalories: calories,
  totalProtein: protein,
  totalCarbs: 10,
  totalFat: 5,
});
const water = (id: string, ml: number): WaterEntry => ({
  id,
  entryName: id,
  timestamp: today(9),
  volumePresetId: 'glass',
  volumeMl: ml,
  ingredients: [],
});
const bowel = (id: string, bristolType?: BowelEntry['bristolType']): BowelEntry => ({
  id,
  timestamp: today(8),
  falseAlarm: false,
  bristolType,
  urgency: 'none',
  hasBlood: false,
  painLevel: 0,
});

const setup = ({
  foodEntries = [] as FoodEntry[],
  waterEntries = [] as WaterEntry[],
  bowelEntries = [] as BowelEntry[],
  profile = { displayName: '', defaultVolumePresetId: 'glass' } as UserProfile,
  reports = { reports: [], error: null as string | null, generating: false },
} = {}) => {
  (useTracking as jest.Mock).mockReturnValue({
    data: { foodEntries, waterEntries, bowelEntries },
    userProfile: profile,
  });
  (useHealthReports as jest.Mock).mockReturnValue({ ...reports, generateReport });
  return render(<StatsScreen />);
};

describe('StatsScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows dashes and empty states when there is no data', () => {
    const { getAllByText, getByText, queryByText } = setup();

    expect(getAllByText('—')).toHaveLength(3);
    expect(getByText('No food data for this period.')).toBeTruthy();
    expect(queryByText('Bowel Health')).toBeNull();
  });

  it('averages calories, water and counts bowel entries over days that have data', () => {
    const { getByText } = setup({
      foodEntries: [food('a', 600, 20), food('b', 400, 10)],
      waterEntries: [water('w1', 250), water('w2', 500)],
      bowelEntries: [bowel('b1', 4), bowel('b2', 6)],
    });

    expect(getByText('1,000')).toBeTruthy();
    expect(getByText('750')).toBeTruthy();
    expect(getByText('Avg kcal/day')).toBeTruthy();
    expect(getByText('Avg ml/day')).toBeTruthy();
  });

  it('shows the bowel section with the average Bristol type', () => {
    const { getByText, getAllByText } = setup({ bowelEntries: [bowel('b1', 4), bowel('b2', 6)] });

    expect(getByText('Bowel Health')).toBeTruthy();
    expect(getByText('5.0')).toBeTruthy();
    expect(getByText('Bristol Type Distribution')).toBeTruthy();
    expect(getAllByText(/^Type [1-7]$/)).toHaveLength(7);
  });

  it('shows macro averages and prompts for goals when none are set', () => {
    const { getByText } = setup({ foodEntries: [food('a', 500, 30)] });

    expect(getByText('Protein')).toBeTruthy();
    expect(getByText('Set nutrition goals in your profile to see targets.')).toBeTruthy();
  });

  it('shows goals in the legend and macro rows when set', () => {
    const { getByText, queryByText } = setup({
      foodEntries: [food('a', 500, 30)],
      profile: {
        displayName: '',
        defaultVolumePresetId: 'glass',
        dailyCalorieGoal: 2000,
        dailyWaterGoalMl: 2500,
        dailyProteinGoal: 120,
      },
    });

    expect(getByText('Goal (2000 kcal)')).toBeTruthy();
    expect(getByText('Goal (2500 ml)')).toBeTruthy();
    expect(queryByText('Set nutrition goals in your profile to see targets.')).toBeNull();
  });

  it('labels the 7 day chart by weekday and the 30 day chart by date', () => {
    const { getAllByText, queryAllByText } = setup();
    const weekdays = /^(Su|Mo|Tu|We|Th|Fr|Sa)$/;
    expect(getAllByText(weekdays)).toHaveLength(14);

    fireEvent.press(getAllByText('30 Days')[0]);

    expect(queryAllByText(weekdays)).toHaveLength(0);
    expect(getAllByText(/^\d{1,2}$/).length).toBeGreaterThan(0);

    fireEvent.press(getAllByText('7 Days')[0]);

    expect(getAllByText(weekdays)).toHaveLength(14);
  });

  it('passes a requested report through to the generator', () => {
    const { getByTestId } = setup();

    fireEvent.press(getByTestId('generate-report-button'));

    expect(generateReport).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });

  it('shows why the reports could not be loaded', () => {
    const { getByText } = setup({ reports: { reports: [], error: 'boom', generating: false } });

    expect(getByText('Could not load reports: boom')).toBeTruthy();
  });

  it('shows the export card', () => {
    expect(setup().getByText('export card')).toBeTruthy();
  });
});
