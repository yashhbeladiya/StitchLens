import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_PRICING } from '../types/estimator';
import type { PricingConfig } from '../types/estimator';

const PRICING_KEY = 'stitchlens_pricing';

export async function loadPricing(): Promise<PricingConfig> {
  try {
    const raw = await AsyncStorage.getItem(PRICING_KEY);
    if (raw === null) { return { ...DEFAULT_PRICING }; }
    // Merge with defaults so any new fields added in future updates
    // don't come back as undefined on existing installs.
    return { ...DEFAULT_PRICING, ...JSON.parse(raw) } as PricingConfig;
  } catch {
    return { ...DEFAULT_PRICING };
  }
}

export async function savePricing(config: PricingConfig): Promise<void> {
  await AsyncStorage.setItem(PRICING_KEY, JSON.stringify(config));
}
