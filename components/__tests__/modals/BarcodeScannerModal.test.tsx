import React from 'react';
import { Alert } from 'react-native';
import { render, act } from '@testing-library/react-native';
import BarcodeScannerModal from '@/components/BarcodeScannerModal';
import { searchFoodByBarcode } from '@/lib/openFoodFactsService';

jest.mock('@/lib/openFoodFactsService');
jest.mock('expo-camera', () => {
  const { View } = require('react-native');
  return {
    useCameraPermissions: () => [{ granted: true }, jest.fn()],
    CameraView: (props: { onBarcodeScanned?: (e: { data: string }) => void }) => (
      <View testID="camera" onBarcodeScanned={props.onBarcodeScanned} />
    ),
  };
});

const mockLookup = searchFoodByBarcode as jest.Mock;
const product = { productName: 'Beans', nutritionData: { caloriesPer100g: 80 } };

const scan = async (api: ReturnType<typeof render>, data = '5012345678900') => {
  await act(async () => {
    await api.getByTestId('camera').props.onBarcodeScanned({ data });
  });
};

describe('BarcodeScannerModal', () => {
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    mockLookup.mockReset();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alertSpy.mockRestore());

  it('returns the product and closes when the barcode is found', async () => {
    mockLookup.mockResolvedValue(product);
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(mockLookup).toHaveBeenCalledWith('5012345678900');
    expect(onResult).toHaveBeenCalledWith(product);
    expect(onClose).toHaveBeenCalled();
  });

  it('tells the user when no product matches and keeps the modal open', async () => {
    mockLookup.mockResolvedValue(null);
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(alertSpy).toHaveBeenCalledWith('Not Found', expect.any(String), expect.any(Array));
    expect(onResult).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('alerts and keeps the modal open when the lookup fails', async () => {
    mockLookup.mockRejectedValue(new Error('offline'));
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(alertSpy).toHaveBeenCalledWith('Error', expect.any(String), expect.any(Array));
    expect(onResult).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores further scans while a lookup is already running', async () => {
    let finish: (value: unknown) => void = () => {};
    mockLookup.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = api.getByTestId('camera').props.onBarcodeScanned({ data: '1' });
    });
    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeUndefined();

    await act(async () => {
      finish(product);
      await first;
    });
    expect(mockLookup).toHaveBeenCalledTimes(1);
  });

  it('scans again after being closed and reopened mid-lookup', async () => {
    mockLookup.mockResolvedValue(null);
    const props = { onResult: jest.fn(), onClose: jest.fn() };
    const api = render(<BarcodeScannerModal visible {...props} />);

    await scan(api);
    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeUndefined();

    api.rerender(<BarcodeScannerModal visible={false} {...props} />);
    api.rerender(<BarcodeScannerModal visible {...props} />);

    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeDefined();
  });
});
