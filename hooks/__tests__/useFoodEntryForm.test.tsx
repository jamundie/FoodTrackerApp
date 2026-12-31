import { renderHook, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useFoodEntryForm } from '@/hooks/useFoodEntryForm';
import { useTracking } from '@/hooks/TrackingContext';
import { analyseMealPhoto } from '@/lib/geminiService';
import type { FoodEntry } from '@/types/tracking';

jest.mock('@/hooks/TrackingContext', () => ({ useTracking: jest.fn() }));
jest.mock('@/lib/geminiService', () => ({ analyseMealPhoto: jest.fn() }));
jest.spyOn(console, 'error').mockImplementation(() => {});
const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const addFoodEntry = jest.fn();
const updateFoodEntry = jest.fn();
const analyse = analyseMealPhoto as jest.Mock;

const existing: FoodEntry = {
  id: 'f-1',
  mealName: 'Lasagne',
  category: 'Dinner',
  timestamp: new Date(2025, 2, 3, 19, 30).toISOString(),
  photoUri: 'file:///meal.jpg',
  ingredients: [
    {
      id: 'i-1',
      name: 'Pasta',
      amount: 150,
      unit: 'g',
      caloriesPer100g: 350.4,
      nutritionData: {
        caloriesPer100g: 350.4,
        proteinPer100g: 12.04,
        carbsPer100g: 70.5,
        fatPer100g: 1.5,
      },
    },
  ],
};

const renderForm = (entry?: FoodEntry, onSuccess?: () => void) =>
  renderHook(() => useFoodEntryForm(entry, onSuccess));

const fillValidMeal = (result: ReturnType<typeof renderForm>['result']) => {
  act(() => result.current.handleMealNameUpdate('Toast'));
  act(() => result.current.handleCategorySelect('Breakfast'));
  act(() => result.current.addIngredient());
  act(() => result.current.updateIngredient(0, 'name', 'Bread'));
  act(() => result.current.updateIngredient(0, 'amount', '100'));
  act(() => result.current.updateIngredient(0, 'caloriesRef', '250'));
};

const submit = (result: ReturnType<typeof renderForm>['result']) =>
  act(async () => {
    await result.current.handleSubmit();
  });

beforeEach(() => {
  jest.clearAllMocks();
  addFoodEntry.mockResolvedValue(undefined);
  updateFoodEntry.mockResolvedValue(undefined);
  (useTracking as jest.Mock).mockReturnValue({ addFoodEntry, updateFoodEntry });
});

describe('useFoodEntryForm creating', () => {
  it('starts empty', () => {
    const { result } = renderForm();

    expect(result.current.mealInfo.mealName).toBe('');
    expect(result.current.mealInfo.category).toBe('');
    expect(result.current.ingredients).toEqual([]);
    expect(result.current.photoUri).toBeUndefined();
  });

  it('refuses to submit without a meal name', async () => {
    const { result } = renderForm();
    act(() => result.current.handleMealNameUpdate('   '));

    await submit(result);

    expect(alertSpy).toHaveBeenCalledWith('Error', 'Please enter a meal name');
    expect(addFoodEntry).not.toHaveBeenCalled();
  });

  it('refuses to submit without a category', async () => {
    const { result } = renderForm();
    act(() => result.current.handleMealNameUpdate('Toast'));

    await submit(result);

    expect(alertSpy).toHaveBeenCalledWith('Error', 'Please select a category');
    expect(addFoodEntry).not.toHaveBeenCalled();
  });

  it('refuses to submit without a complete ingredient', async () => {
    const { result } = renderForm();
    act(() => result.current.handleMealNameUpdate('Toast'));
    act(() => result.current.handleCategorySelect('Breakfast'));
    act(() => result.current.addIngredient());
    act(() => result.current.updateIngredient(0, 'name', 'Bread'));

    await submit(result);

    expect(alertSpy).toHaveBeenCalledWith('Error', 'Please add at least one ingredient');
    expect(addFoodEntry).not.toHaveBeenCalled();
  });

  it('saves a processed entry with totals, then clears the form and tells the user', async () => {
    const onSuccess = jest.fn();
    const { result } = renderForm(undefined, onSuccess);
    fillValidMeal(result);

    await submit(result);

    expect(addFoodEntry).toHaveBeenCalledTimes(1);
    expect(addFoodEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        mealName: 'Toast',
        category: 'Breakfast',
        totalCalories: 250,
        ingredients: [
          expect.objectContaining({ name: 'Bread', amount: 100, calculatedCalories: 250 }),
        ],
      }),
    );
    expect(alertSpy).toHaveBeenCalledWith('Success', 'Food entry added successfully!');
    expect(onSuccess).toHaveBeenCalled();
    expect(result.current.mealInfo.mealName).toBe('');
    expect(result.current.ingredients).toEqual([]);
  });

  it('keeps what the user typed and shows an error when saving fails', async () => {
    addFoodEntry.mockRejectedValue(new Error('network'));
    const onSuccess = jest.fn();
    const { result } = renderForm(undefined, onSuccess);
    fillValidMeal(result);

    await submit(result);

    expect(alertSpy).toHaveBeenCalledWith('Error', 'Failed to save entry. Please try again.');
    expect(onSuccess).not.toHaveBeenCalled();
    expect(result.current.mealInfo.mealName).toBe('Toast');
    expect(result.current.ingredients).toHaveLength(1);
    expect(result.current.submitting).toBe(false);
  });

  it('ignores a second submit while the first is still saving', async () => {
    let finish: () => void = () => {};
    addFoodEntry.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { result } = renderForm();
    fillValidMeal(result);

    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.handleSubmit();
    });
    act(() => {
      second = result.current.handleSubmit();
    });
    expect(addFoodEntry).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish();
      await Promise.all([first, second]);
    });
  });

  it('attaches and removes a photo independently of the ingredients', () => {
    const { result } = renderForm();
    act(() => result.current.addIngredient());

    act(() => result.current.handlePhotoSelect('file:///a.jpg'));
    expect(result.current.photoUri).toBe('file:///a.jpg');
    expect(result.current.ingredients).toHaveLength(1);

    act(() => result.current.handlePhotoRemove());
    expect(result.current.photoUri).toBeUndefined();
    expect(result.current.ingredients).toHaveLength(1);
  });

  it('submits the photo with the entry', async () => {
    const { result } = renderForm();
    fillValidMeal(result);
    act(() => result.current.handlePhotoSelect('file:///a.jpg'));

    await submit(result);

    expect(addFoodEntry).toHaveBeenCalledWith(
      expect.objectContaining({ photoUri: 'file:///a.jpg' }),
    );
  });
});

describe('useFoodEntryForm editing', () => {
  it('pre-fills the form from the entry', () => {
    const { result } = renderForm(existing);

    expect(result.current.mealInfo).toMatchObject({
      mealName: 'Lasagne',
      category: 'Dinner',
      selectedTime: { hours: 19, minutes: 30 },
    });
    expect(result.current.photoUri).toBe('file:///meal.jpg');
    expect(result.current.ingredients).toEqual([
      expect.objectContaining({
        name: 'Pasta',
        amount: '150',
        unit: 'g',
        caloriesRef: '350',
        proteinPer100g: '12.0',
        carbsPer100g: '70.5',
        fatPer100g: '1.5',
      }),
    ]);
  });

  it('does not pre-fill a remote photo URL', () => {
    const { result } = renderForm({ ...existing, photoUri: 'https://x.test/p.jpg' });

    expect(result.current.photoUri).toBeUndefined();
  });

  it('updates the entry under its original id rather than adding a new one', async () => {
    const onSuccess = jest.fn();
    const { result } = renderForm(existing, onSuccess);
    act(() => result.current.handleMealNameUpdate('Big lasagne'));

    await submit(result);

    expect(addFoodEntry).not.toHaveBeenCalled();
    expect(updateFoodEntry).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'f-1', mealName: 'Big lasagne', category: 'Dinner' }),
    );
    expect(alertSpy).toHaveBeenCalledWith('Success', 'Food entry updated successfully!');
    expect(onSuccess).toHaveBeenCalled();
    expect(result.current.mealInfo.mealName).toBe('Big lasagne');
  });

  it('shows an error and stays on the form when the update fails', async () => {
    updateFoodEntry.mockRejectedValue(new Error('rls'));
    const onSuccess = jest.fn();
    const { result } = renderForm(existing, onSuccess);

    await submit(result);

    expect(alertSpy).toHaveBeenCalledWith('Error', 'Failed to save entry. Please try again.');
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('useFoodEntryForm ingredients and pickers', () => {
  it('adds, edits and removes ingredient rows', () => {
    const { result } = renderForm();
    act(() => result.current.addIngredient());
    act(() => result.current.addIngredient());
    act(() => result.current.updateIngredient(1, 'name', 'Egg'));
    expect(result.current.ingredients.map((i) => i.name)).toEqual(['', 'Egg']);

    act(() => result.current.removeIngredient(0));

    expect(result.current.ingredients.map((i) => i.name)).toEqual(['Egg']);
  });

  it('fills a row from a lookup result and records its source', () => {
    const { result } = renderForm();
    act(() => result.current.addIngredient());

    act(() =>
      result.current.applyNutritionToIngredient(0, {
        productName: 'Whole milk',
        nutritionData: { caloriesPer100g: 61.4, proteinPer100g: 3.25, fiberPer100g: 0 },
      }),
    );

    expect(result.current.ingredients[0]).toMatchObject({
      name: 'Whole milk',
      caloriesRef: '61',
      proteinPer100g: '3.3',
      carbsPer100g: undefined,
      fiberPer100g: '0.0',
      nutritionSource: 'open_food_facts',
    });
  });

  it('closes each picker once a choice is made', () => {
    const { result } = renderForm();
    act(() => result.current.setShowCategoryDropdown(true));
    act(() => result.current.handleCategorySelect('Snack'));
    expect(result.current.showCategoryDropdown).toBe(false);
    expect(result.current.mealInfo.category).toBe('Snack');

    act(() => result.current.setShowDatePicker(true));
    act(() => result.current.handleDateSelect(new Date(2025, 5, 1)));
    expect(result.current.showDatePicker).toBe(false);
    expect(result.current.mealInfo.selectedDate).toEqual(new Date(2025, 5, 1));

    act(() => result.current.setShowTimePicker(true));
    act(() => result.current.handleTimeSelect(7, 15));
    expect(result.current.showTimePicker).toBe(false);
    expect(result.current.mealInfo.selectedTime).toEqual({ hours: 7, minutes: 15 });
  });

  it('keeps a picked date and time in the saved timestamp', async () => {
    const { result } = renderForm();
    fillValidMeal(result);
    act(() => result.current.handleDateSelect(new Date(2025, 5, 1)));
    act(() => result.current.handleTimeSelect(7, 15));

    await submit(result);

    const saved = addFoodEntry.mock.calls[0][0] as FoodEntry;
    expect(new Date(saved.timestamp)).toEqual(new Date(2025, 5, 1, 7, 15));
  });
});

describe('useFoodEntryForm photo analysis', () => {
  const detected = (name: string, grams = 100) => ({
    productName: name,
    estimatedWeightG: grams,
    nutritionData: {
      caloriesPer100g: 165.4,
      proteinPer100g: 31.04,
      carbsPer100g: 0,
      fatPer100g: 3.6,
      fiberPer100g: 0,
    },
  });

  const analyse$ = (result: ReturnType<typeof renderForm>['result']) =>
    act(async () => {
      await result.current.analysePhoto();
    });

  it('does nothing without a photo', async () => {
    const { result } = renderForm();

    await analyse$(result);

    expect(analyse).not.toHaveBeenCalled();
  });

  it('fills blank rows first, keeps typed rows, and appends the overflow', async () => {
    analyse.mockResolvedValue([
      detected('Chicken', 150),
      detected('Rice', 180),
      detected('Peas', 60),
    ]);
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));
    act(() => result.current.addIngredient());
    act(() => result.current.updateIngredient(0, 'name', 'My own row'));
    act(() => result.current.addIngredient());

    await analyse$(result);

    expect(result.current.ingredients.map((i) => i.name)).toEqual(['My own row', 'Rice', 'Peas']);
    expect(result.current.ingredients[1]).toMatchObject({
      amount: '180',
      unit: 'g',
      caloriesRef: '165',
      proteinPer100g: '31.0',
      nutritionSource: 'gemini_vision',
    });
  });

  it('leaves the amount blank when the estimate is missing', async () => {
    analyse.mockResolvedValue([{ ...detected('Salt'), estimatedWeightG: undefined }]);
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));

    await analyse$(result);

    expect(result.current.ingredients[0].amount).toBe('');
  });

  it('tells the user when nothing was detected and leaves the ingredients alone', async () => {
    analyse.mockResolvedValue([]);
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));

    await analyse$(result);

    expect(alertSpy).toHaveBeenCalledWith('No ingredients detected', expect.any(String));
    expect(result.current.ingredients).toEqual([]);
    expect(result.current.analysingPhoto).toBe(false);
  });

  it('shows the failure message and stops the spinner when analysis throws', async () => {
    analyse.mockRejectedValue(new Error('Gemini returned an unreadable response'));
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));

    await analyse$(result);

    expect(alertSpy).toHaveBeenCalledWith(
      'Analysis failed',
      'Gemini returned an unreadable response',
    );
    expect(result.current.analysingPhoto).toBe(false);
  });

  it('does not start a second analysis while one is running', async () => {
    let finish: (v: unknown[]) => void = () => {};
    analyse.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));

    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.analysePhoto();
    });
    expect(result.current.analysingPhoto).toBe(true);
    act(() => {
      second = result.current.analysePhoto();
    });
    expect(analyse).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish([]);
      await Promise.all([first, second]);
    });
  });

  it('refuses to save or change the photo while analysing', async () => {
    let finish: (results: unknown[]) => void = () => {};
    analyse.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = renderForm();
    fillValidMeal(result);
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.analysePhoto();
    });

    act(() => result.current.handlePhotoSelect('file:///other.jpg'));
    act(() => result.current.handlePhotoRemove());
    await submit(result);

    expect(result.current.photoUri).toBe('file:///plate.jpg');
    expect(addFoodEntry).not.toHaveBeenCalled();
    await act(async () => {
      finish([]);
      await pending;
    });
    await submit(result);
    expect(addFoodEntry).toHaveBeenCalledTimes(1);
  });

  it('writes to ingredients only and never touches the photo', async () => {
    analyse.mockResolvedValue([detected('Chicken')]);
    const { result } = renderForm();
    act(() => result.current.handlePhotoSelect('file:///plate.jpg'));

    await analyse$(result);

    expect(result.current.photoUri).toBe('file:///plate.jpg');
  });
});
