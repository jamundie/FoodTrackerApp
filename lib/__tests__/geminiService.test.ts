import * as FileSystem from 'expo-file-system';
import { analyseMealPhoto } from '@/lib/geminiService';
import { analyseMealPhotoRemote } from '@/lib/trackingService';

jest.mock('expo-file-system', () => ({
  EncodingType: { Base64: 'base64' },
  readAsStringAsync: jest.fn(),
}));
jest.mock('@/lib/trackingService', () => ({ analyseMealPhotoRemote: jest.fn() }));

const analyseRemote = analyseMealPhotoRemote as jest.Mock;
const readFile = FileSystem.readAsStringAsync as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  readFile.mockResolvedValue('QUJD');
  analyseRemote.mockResolvedValue([]);
});

const rice = {
  name: 'Brown rice',
  estimatedWeightG: 180,
  caloriesPer100g: 112,
  proteinPer100g: 2.6,
  carbsPer100g: 23,
  fatPer100g: 0.9,
  fiberPer100g: 1.8,
};

describe('analyseMealPhoto', () => {
  it('maps detected ingredients onto the shared FoodSearchResult shape', async () => {
    analyseRemote.mockResolvedValue([rice]);

    expect(await analyseMealPhoto('file:///photo.jpg')).toEqual([
      {
        productName: 'Brown rice',
        estimatedWeightG: 180,
        nutritionData: {
          caloriesPer100g: 112,
          proteinPer100g: 2.6,
          carbsPer100g: 23,
          fatPer100g: 0.9,
          fiberPer100g: 1.8,
        },
      },
    ]);
  });

  it('returns an empty list when nothing was detected', async () => {
    expect(await analyseMealPhoto('file:///photo.jpg')).toEqual([]);
  });

  it('sends the file contents as base64', async () => {
    await analyseMealPhoto('file:///photo.jpg');

    expect(readFile).toHaveBeenCalledWith('file:///photo.jpg', { encoding: 'base64' });
    expect(analyseRemote).toHaveBeenCalledWith('QUJD', 'image/jpeg');
  });

  it('adds the file:// scheme to a bare path, which expo-file-system requires', async () => {
    await analyseMealPhoto('/data/photo.jpg');

    expect(readFile).toHaveBeenCalledWith('file:///data/photo.jpg', expect.anything());
  });

  it.each([
    ['file:///a.png', 'image/png'],
    ['file:///a.PNG', 'image/png'],
    ['file:///a.webp', 'image/webp'],
    ['file:///a.gif', 'image/gif'],
    ['file:///a.jpg', 'image/jpeg'],
    ['file:///a.jpeg', 'image/jpeg'],
    ['file:///camera-output', 'image/jpeg'],
  ])('sends %s as %s', async (uri, mimeType) => {
    await analyseMealPhoto(uri);

    expect(analyseRemote).toHaveBeenCalledWith('QUJD', mimeType);
  });

  it('propagates a failure reading the photo without calling the function', async () => {
    readFile.mockRejectedValue(new Error('File not found'));

    await expect(analyseMealPhoto('file:///gone.jpg')).rejects.toThrow('File not found');
    expect(analyseRemote).not.toHaveBeenCalled();
  });

  it('propagates a remote analysis failure so the caller can alert the user', async () => {
    analyseRemote.mockRejectedValue(new Error('Gemini returned an unreadable response'));

    await expect(analyseMealPhoto('file:///photo.jpg')).rejects.toThrow('unreadable response');
  });
});
