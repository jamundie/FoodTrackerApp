import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTracking } from './TrackingContext';
import { Ingredient, IngredientFormData } from '@/types/ingredient';
import { FoodEntry, FoodCategory } from '@/types/tracking';
import { MealInfoData } from '@/components/MealInfoForm';
import { processIngredients, createFoodEntry } from '@/utils/foodHelpers';
import { createTimestamp, getCurrentTimeSlot } from '@/utils/dateUtils';
import { useDefaultDateTime } from './useDefaultDateTime';
import type { FoodSearchResult } from '@/types/ingredient';
import { analyseMealPhoto } from '@/lib/geminiService';

// Convert a domain Ingredient back to editable form data
function ingredientToFormData(ing: Ingredient): IngredientFormData {
  return {
    name: ing.name,
    amount: String(ing.amount),
    unit: ing.unit,
    caloriesRef: ing.caloriesPer100g !== undefined ? String(Math.round(ing.caloriesPer100g)) : '',
    proteinPer100g:
      ing.nutritionData?.proteinPer100g !== undefined
        ? String(ing.nutritionData.proteinPer100g.toFixed(1))
        : undefined,
    carbsPer100g:
      ing.nutritionData?.carbsPer100g !== undefined
        ? String(ing.nutritionData.carbsPer100g.toFixed(1))
        : undefined,
    fatPer100g:
      ing.nutritionData?.fatPer100g !== undefined
        ? String(ing.nutritionData.fatPer100g.toFixed(1))
        : undefined,
  };
}

function defaultMealInfo(): MealInfoData {
  return {
    mealName: '',
    category: '',
    selectedDate: new Date(),
    selectedTime: getCurrentTimeSlot(),
  };
}

function entryToMealInfo(entry: FoodEntry): MealInfoData {
  const ts = new Date(entry.timestamp);
  return {
    mealName: entry.mealName,
    category: entry.category,
    selectedDate: ts,
    selectedTime: { hours: ts.getHours(), minutes: ts.getMinutes() },
  };
}

export const useFoodEntryForm = (initialEntry?: FoodEntry, onSuccess?: () => void) => {
  const { addFoodEntry, updateFoodEntry } = useTracking();
  const isEditing = !!initialEntry;

  const [mealInfo, setMealInfo] = useState<MealInfoData>(
    initialEntry ? entryToMealInfo(initialEntry) : defaultMealInfo(),
  );

  const { markTouched, reset: resetDefaultDateTime } = useDefaultDateTime(
    !isEditing,
    useCallback((selectedDate, selectedTime) => {
      setMealInfo((prev) => ({ ...prev, selectedDate, selectedTime }));
    }, []),
  );

  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [ingredients, setIngredients] = useState<IngredientFormData[]>(
    initialEntry ? initialEntry.ingredients.map(ingredientToFormData) : [],
  );

  const [photoUri, setPhotoUri] = useState<string | undefined>(
    // Don't pre-fill storage paths (encrypted blobs); only local file:// URIs are displayable
    initialEntry?.photoUri?.startsWith('http') ? undefined : initialEntry?.photoUri,
  );

  const [analysingPhoto, setAnalysingPhoto] = useState(false);

  // The photo and the form are frozen during analysis, so results can only land where they came from.
  const handlePhotoSelect = useCallback(
    (uri: string) => {
      if (!analysingPhoto) setPhotoUri(uri);
    },
    [analysingPhoto],
  );

  const handlePhotoRemove = useCallback(() => {
    if (!analysingPhoto) setPhotoUri(undefined);
  }, [analysingPhoto]);

  /**
   * Calls Gemini Vision on the current photoUri and fans the results into
   * ingredient rows. Existing rows are replaced only if they are blank; new
   * rows are appended for any overflow results.
   */
  const analysePhoto = useCallback(async () => {
    if (!photoUri || analysingPhoto) return;
    setAnalysingPhoto(true);
    try {
      const results = await analyseMealPhoto(photoUri);
      if (results.length === 0) {
        Alert.alert(
          'No ingredients detected',
          'Gemini could not identify any food items in this photo. Try a clearer shot.',
        );
        return;
      }
      setIngredients((prev) => {
        const next = [...prev];
        results.forEach((result, i) => {
          const nd = result.nutritionData;
          const row = {
            name: result.productName,
            amount: result.estimatedWeightG ? String(result.estimatedWeightG) : '',
            unit: 'g' as const,
            caloriesRef: String(Math.round(nd.caloriesPer100g)),
            proteinPer100g:
              nd.proteinPer100g !== undefined ? String(nd.proteinPer100g.toFixed(1)) : undefined,
            carbsPer100g:
              nd.carbsPer100g !== undefined ? String(nd.carbsPer100g.toFixed(1)) : undefined,
            fatPer100g: nd.fatPer100g !== undefined ? String(nd.fatPer100g.toFixed(1)) : undefined,
            fiberPer100g:
              nd.fiberPer100g !== undefined ? String(nd.fiberPer100g.toFixed(1)) : undefined,
            nutritionSource: 'gemini_vision' as const,
          };
          if (i < next.length) {
            // Replace blank rows in-place; append when there are more results than rows
            next[i] = next[i].name.trim() === '' ? row : next[i];
          } else {
            next.push(row);
          }
        });
        return next;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Analysis failed', message);
    } finally {
      setAnalysingPhoto(false);
    }
  }, [photoUri, analysingPhoto]);

  const addIngredient = useCallback(() => {
    setIngredients((prev) => [...prev, { name: '', amount: '', unit: 'g', caloriesRef: '' }]);
  }, []);

  const updateIngredient = useCallback(
    (index: number, field: keyof IngredientFormData, value: string) => {
      setIngredients((prev) => {
        const updated = [...prev];
        updated[index] = { ...updated[index], [field]: value };
        return updated;
      });
    },
    [],
  );

  /** Populate an ingredient row from an Open Food Facts (or future Gemini) result. */
  const applyNutritionToIngredient = useCallback((index: number, result: FoodSearchResult) => {
    setIngredients((prev) => {
      const updated = [...prev];
      const nd = result.nutritionData;
      updated[index] = {
        ...updated[index],
        name: result.productName,
        caloriesRef: String(Math.round(nd.caloriesPer100g)),
        proteinPer100g:
          nd.proteinPer100g !== undefined ? String(nd.proteinPer100g.toFixed(1)) : undefined,
        carbsPer100g:
          nd.carbsPer100g !== undefined ? String(nd.carbsPer100g.toFixed(1)) : undefined,
        fatPer100g: nd.fatPer100g !== undefined ? String(nd.fatPer100g.toFixed(1)) : undefined,
        fiberPer100g:
          nd.fiberPer100g !== undefined ? String(nd.fiberPer100g.toFixed(1)) : undefined,
        nutritionSource: 'open_food_facts',
      };
      return updated;
    });
  }, []);

  const removeIngredient = useCallback((index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleCategorySelect = useCallback((selectedCategory: FoodCategory) => {
    setMealInfo((prev) => ({
      ...prev,
      category: selectedCategory,
    }));
    setShowCategoryDropdown(false);
  }, []);

  const handleDateSelect = useCallback(
    (date: Date) => {
      markTouched();
      setMealInfo((prev) => ({
        ...prev,
        selectedDate: date,
      }));
      setShowDatePicker(false);
    },
    [markTouched],
  );

  const handleTimeSelect = useCallback(
    (hours: number, minutes: number) => {
      markTouched();
      setMealInfo((prev) => ({
        ...prev,
        selectedTime: { hours, minutes },
      }));
      setShowTimePicker(false);
    },
    [markTouched],
  );

  const handleMealNameUpdate = useCallback((name: string) => {
    setMealInfo((prev) => ({
      ...prev,
      mealName: name,
    }));
  }, []);

  const validateForm = useCallback((): boolean => {
    if (!mealInfo.mealName.trim()) {
      Alert.alert('Error', 'Please enter a meal name');
      return false;
    }

    if (!mealInfo.category) {
      Alert.alert('Error', 'Please select a category');
      return false;
    }

    const validIngredients = ingredients.filter(
      (ingredient) => ingredient.name.trim() && ingredient.amount.trim(),
    );

    if (validIngredients.length === 0) {
      Alert.alert('Error', 'Please add at least one ingredient');
      return false;
    }

    return true;
  }, [mealInfo, ingredients]);

  const resetForm = useCallback(() => {
    setMealInfo({
      mealName: '',
      category: '',
      selectedDate: new Date(),
      selectedTime: getCurrentTimeSlot(),
    });
    resetDefaultDateTime();
    setShowCategoryDropdown(false);
    setIngredients([]);
    setPhotoUri(undefined);
  }, [resetDefaultDateTime]);

  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    if (submitting || analysingPhoto) return;
    if (!validateForm()) return;

    const processedIngredients = processIngredients(ingredients);
    const timestamp = createTimestamp(mealInfo.selectedDate, mealInfo.selectedTime);

    setSubmitting(true);
    try {
      if (isEditing && initialEntry) {
        // Reuse createFoodEntry for calorie recalculation, then restore the original ID
        const baseEntry = createFoodEntry(
          mealInfo.mealName,
          mealInfo.category as FoodCategory,
          timestamp,
          processedIngredients,
          photoUri,
        );
        const updatedEntry: FoodEntry = { ...baseEntry, id: initialEntry.id };
        await updateFoodEntry(updatedEntry);
        Alert.alert('Success', 'Food entry updated successfully!');
      } else {
        const foodEntry = createFoodEntry(
          mealInfo.mealName,
          mealInfo.category as FoodCategory,
          timestamp,
          processedIngredients,
          photoUri,
        );
        await addFoodEntry(foodEntry);
        resetForm();
        Alert.alert('Success', 'Food entry added successfully!');
      }
      onSuccess?.();
    } catch (err) {
      console.error('[useFoodEntryForm] handleSubmit:', err);
      Alert.alert('Error', 'Failed to save entry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    analysingPhoto,
    mealInfo,
    ingredients,
    photoUri,
    isEditing,
    initialEntry,
    addFoodEntry,
    updateFoodEntry,
    validateForm,
    resetForm,
    onSuccess,
  ]);

  return {
    // State
    mealInfo,
    ingredients,
    photoUri,
    submitting,
    analysingPhoto,
    showCategoryDropdown,
    showDatePicker,
    showTimePicker,

    // Handlers
    handleSubmit,
    handleMealNameUpdate,
    handleCategorySelect,
    handleDateSelect,
    handleTimeSelect,
    handlePhotoSelect,
    handlePhotoRemove,
    analysePhoto,
    addIngredient,
    updateIngredient,
    removeIngredient,
    applyNutritionToIngredient,

    // Modal controls
    setShowCategoryDropdown,
    setShowDatePicker,
    setShowTimePicker,
  };
};
