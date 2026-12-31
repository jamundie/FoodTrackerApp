const DAYS = 90;
const BLOOD_DAYS_AGO = 12;

// name, amount (g or ml), then per 100: kcal, protein, carbs, fat, fibre
const FOODS = {
  porridge: ['Oat porridge', 250, 70, 2.5, 12, 1.5, 1.7],
  milk: ['Milk', 150, 64, 3.4, 4.8, 3.6, 0],
  banana: ['Banana', 120, 89, 1.1, 23, 0.3, 2.6],
  toast: ['Wholemeal bread', 80, 247, 13, 41, 3.4, 7],
  eggs: ['Eggs', 110, 155, 13, 1.1, 11, 0],
  cheese: ['Cheddar cheese', 40, 403, 25, 1.3, 33, 0],
  chicken: ['Chicken breast', 150, 165, 31, 0, 3.6, 0],
  rice: ['Basmati rice', 180, 130, 2.7, 28, 0.3, 0.4],
  pasta: ['Pasta', 180, 158, 5.8, 31, 0.9, 1.8],
  salad: ['Mixed salad', 100, 20, 1.2, 3.5, 0.2, 2],
  salmon: ['Salmon fillet', 130, 208, 20, 0, 13, 0],
  potatoes: ['Potatoes', 200, 87, 1.9, 20, 0.1, 1.8],
  curry: ['Chilli curry sauce', 150, 110, 2.5, 8, 7.5, 2],
  onion: ['Onion', 60, 40, 1.1, 9.3, 0.1, 1.7],
  apple: ['Apple', 180, 52, 0.3, 14, 0.2, 2.4],
  yoghurt: ['Greek yoghurt', 150, 97, 9, 3.6, 5, 0],
};

const MEALS = {
  Breakfast: {
    hour: 8,
    options: [
      ['Porridge and banana', 'porridge', 'banana'],
      ['Porridge with milk', 'porridge', 'milk'],
      ['Eggs on toast', 'eggs', 'toast'],
    ],
  },
  Lunch: {
    hour: 13,
    options: [
      ['Cheese sandwich', 'toast', 'cheese', 'salad'],
      ['Chicken salad', 'chicken', 'salad', 'toast'],
      ['Chicken and rice', 'chicken', 'rice'],
    ],
  },
  Dinner: {
    hour: 19,
    options: [
      ['Salmon and potatoes', 'salmon', 'potatoes', 'salad'],
      ['Chicken curry', 'chicken', 'curry', 'rice', 'onion'],
      ['Cheesy pasta', 'pasta', 'cheese', 'onion'],
    ],
  },
  Snack: {
    hour: 16,
    options: [
      ['Apple', 'apple'],
      ['Yoghurt', 'yoghurt'],
    ],
  },
};

const DRINKS = [
  ['Glass of water', 'glass', 250],
  ['Cup of tea', 'cup_regular', 240],
  ['Coffee', 'cup_small', 150],
  ['Large bottle', 'pint', 568],
];

// mulberry32: the same seed always produces the same dataset.
function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (value) => Math.round(value * 100) / 100;

/**
 * Rows for every entry table covering the `days` days up to `now`, never later than `now`.
 * Dairy and spicy dinners are followed by looser stools so that health reports find correlations.
 */
function buildDataset({ userId, now = new Date(), days = DAYS, seed = 1 }) {
  const random = createRandom(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const idPrefix = `seed-${userId.slice(0, 8)}`;
  const rows = {
    foodEntries: [],
    foodIngredients: [],
    waterEntries: [],
    bowelEntries: [],
  };

  const at = (daysAgo, hour) => {
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(Math.floor(hour), pick([0, 15, 30, 45]), 0, 0);
    return date;
  };

  const addMeal = (daysAgo, category) => {
    const { hour, options } = MEALS[category];
    const [mealName, ...keys] = pick(options);
    const timestamp = at(daysAgo, hour);
    if (timestamp > now) return keys;

    const id = `${idPrefix}-f-${rows.foodEntries.length}`;
    const ingredients = keys.map((key, index) => {
      const [name, amount, kcal, protein, carbs, fat, fibre] = FOODS[key];
      const scaled = (per100) => round((per100 * amount) / 100);
      return {
        id: `${id}-${index}`,
        food_entry_id: id,
        user_id: userId,
        name,
        amount,
        unit: key === 'milk' ? 'ml' : 'g',
        calories_per_100g: kcal,
        protein_per_100g: protein,
        carbs_per_100g: carbs,
        fat_per_100g: fat,
        fiber_per_100g: fibre,
        calculated_calories: scaled(kcal),
        calculated_protein: scaled(protein),
        calculated_carbs: scaled(carbs),
        calculated_fat: scaled(fat),
        calculated_fiber: scaled(fibre),
        nutrition_source: 'manual',
      };
    });
    const total = (field) => round(ingredients.reduce((sum, item) => sum + item[field], 0));

    rows.foodIngredients.push(...ingredients);
    rows.foodEntries.push({
      id,
      user_id: userId,
      meal_name: mealName,
      category,
      timestamp: timestamp.toISOString(),
      total_calories: total('calculated_calories'),
      total_protein: total('calculated_protein'),
      total_carbs: total('calculated_carbs'),
      total_fat: total('calculated_fat'),
      total_fiber: total('calculated_fiber'),
    });
    return keys;
  };

  const addBowel = (daysAgo, hour, fields) => {
    const timestamp = at(daysAgo, hour);
    if (timestamp > now) return;
    rows.bowelEntries.push({
      id: `${idPrefix}-b-${rows.bowelEntries.length}`,
      user_id: userId,
      timestamp: timestamp.toISOString(),
      false_alarm: false,
      bristol_type: 4,
      volume: 'average',
      urgency: 'none',
      has_blood: false,
      pain_level: 0,
      notes: null,
      ...fields,
    });
  };

  let upsetLastNight = false;
  for (let daysAgo = days - 1; daysAgo >= 0; daysAgo -= 1) {
    addMeal(daysAgo, 'Breakfast');
    addMeal(daysAgo, 'Lunch');
    if (random() < 0.4) addMeal(daysAgo, 'Snack');

    if (upsetLastNight && random() < 0.8) {
      addBowel(daysAgo, 7, {
        bristol_type: pick([5, 6, 6, 7]),
        urgency: pick(['mild', 'moderate', 'urgent']),
        pain_level: pick([2, 3, 4, 5]),
      });
    } else if (random() < 0.85) {
      addBowel(daysAgo, pick([7, 9]), {
        bristol_type: pick([2, 3, 4, 4, 4]),
        volume: pick(['little', 'average', 'average', 'above_average']),
      });
    }
    if (random() < 0.08) {
      addBowel(daysAgo, 15, {
        false_alarm: true,
        bristol_type: null,
        volume: null,
        urgency: 'mild',
        pain_level: 1,
      });
    }
    // One recorded-blood entry, so the report's "see a doctor" instruction can be exercised.
    if (daysAgo === BLOOD_DAYS_AGO) {
      addBowel(daysAgo, 11, { bristol_type: 3, has_blood: true, pain_level: 4 });
    }

    const dinner = addMeal(daysAgo, 'Dinner');
    upsetLastNight = dinner.includes('cheese') || dinner.includes('curry');

    const drinks = 4 + Math.floor(random() * 4);
    for (let i = 0; i < drinks; i += 1) {
      const [name, preset, ml] = pick(DRINKS);
      const timestamp = at(daysAgo, 7 + i * 2);
      if (timestamp > now) continue;
      rows.waterEntries.push({
        id: `${idPrefix}-w-${rows.waterEntries.length}`,
        user_id: userId,
        entry_name: name,
        timestamp: timestamp.toISOString(),
        volume_preset_id: preset,
        volume_ml: ml,
        total_volume: ml,
      });
    }
  }

  return rows;
}

module.exports = { buildDataset, DAYS };
