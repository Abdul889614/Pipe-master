import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  MaxAdContentRating,
  NativeAdFeed,
  NativeAdTemplate,
} from '@capacitor-community/admob';

/**
 * Pipe Master Google AdMob configuration.
 * Publisher ID: pub-7381528584774606
 * Every unit ID can still be overridden via VITE_ADMOB_* environment variables.
 */
export const ADMOB_PUBLISHER_ID = 'pub-7381528584774606';
export const ADMOB_APP_ID = 'ca-app-pub-7381528584774606~5316783420';

const DEFAULT_AD_UNIT_IDS = {
  banner: 'ca-app-pub-7381528584774606/8768943273',
  interstitial: 'ca-app-pub-7381528584774606/5922967287',
  native: 'ca-app-pub-7381528584774606/3725692123',
  rewarded: 'ca-app-pub-7381528584774606/3683816759',
};

const BANNER_ID = import.meta.env.VITE_ADMOB_BANNER_ID || DEFAULT_AD_UNIT_IDS.banner;
const INTERSTITIAL_ID =
  import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || DEFAULT_AD_UNIT_IDS.interstitial;
export const NATIVE_AD_ID =
  import.meta.env.VITE_ADMOB_NATIVE_ID || DEFAULT_AD_UNIT_IDS.native;
const REWARDED_ID = import.meta.env.VITE_ADMOB_REWARDED_ID || DEFAULT_AD_UNIT_IDS.rewarded;

const IS_TESTING =
  import.meta.env.VITE_ADMOB_TESTING !== undefined
    ? import.meta.env.VITE_ADMOB_TESTING !== 'false'
    : false;

/** Show interstitial ads cleanly once every N completed levels (never mid-puzzle) */
const INTERSTITIAL_INTERVAL_LEVELS = 3;

let initialized = false;
let bannerVisible = false;
let interstitialReady = false;
let rewardedReady = false;
let completedSinceLastAd = 0;

/** Returns true only inside a native Capacitor Android/iOS app build */
export function isNativeAdMobAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

/** Initialize the Google Mobile Ads SDK once on native platforms */
export async function initializeAdMob(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  if (initialized) return true;

  try {
    await AdMob.initialize({
      initializeForTesting: IS_TESTING,
      maxAdContentRating: MaxAdContentRating.General,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    });
    initialized = true;

    // Preload interstitial & rewarded formats in the background
    void prepareInterstitial();
    void prepareRewarded();
    return true;
  } catch {
    return false;
  }
}

/** Keep AdMob video ad audio synced with the game's sound toggle */
export async function syncAdMobMuted(muted: boolean): Promise<void> {
  if (!initialized || !isNativeAdMobAvailable()) return;
  try {
    await AdMob.setApplicationMuted({ muted });
  } catch {
    // Non-fatal
  }
}

/** Show an adaptive bottom banner ad (returns true if displayed natively) */
export async function showBannerAd(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  if (bannerVisible) return true;

  const ready = await initializeAdMob();
  if (!ready) return false;

  try {
    await AdMob.showBanner({
      adId: BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: IS_TESTING,
    });
    bannerVisible = true;
    return true;
  } catch {
    return false;
  }
}

/** Hide the active banner ad if visible */
export async function hideBannerAd(): Promise<void> {
  if (!isNativeAdMobAvailable() || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
    bannerVisible = false;
  } catch {
    // Non-fatal
  }
}

/** Create a NativeAdFeed configured with the Pipe Master native ad unit */
export async function createNativeAdFeed(
  feedId: string,
  scrollElement?: HTMLElement | null
): Promise<NativeAdFeed | null> {
  if (!isNativeAdMobAvailable()) return null;

  const ready = await initializeAdMob();
  if (!ready) return null;

  try {
    return await NativeAdFeed.create({
      feedId,
      adId: NATIVE_AD_ID,
      isTesting: IS_TESTING,
      template: NativeAdTemplate.Small,
      scrollElement: scrollElement ?? undefined,
      style: {
        backgroundColor: '#FFFFFF',
        borderColor: '#DCE9F7',
        borderWidth: 1,
        cornerRadius: 16,
        headlineColor: '#143252',
        bodyColor: '#48698A',
        callToActionBackgroundColor: '#0095D5',
        callToActionTextColor: '#FFFFFF',
      },
    });
  } catch {
    return null;
  }
}

/** Preload the next interstitial ad */
export async function prepareInterstitial(): Promise<void> {
  if (!initialized || !isNativeAdMobAvailable()) return;
  try {
    await AdMob.prepareInterstitial({
      adId: INTERSTITIAL_ID,
      isTesting: IS_TESTING,
    });
    interstitialReady = true;
  } catch {
    interstitialReady = false;
  }
}

/** Record a level completion and show an interstitial ad when the frequency cap hits */
export async function maybeShowInterstitialAfterLevel(): Promise<void> {
  if (!isNativeAdMobAvailable()) return;

  completedSinceLastAd += 1;
  if (completedSinceLastAd < INTERSTITIAL_INTERVAL_LEVELS) {
    if (!interstitialReady) {
      void prepareInterstitial();
    }
    return;
  }

  const ready = await initializeAdMob();
  if (!ready) return;

  if (!interstitialReady) {
    await prepareInterstitial();
  }
  if (!interstitialReady) return;

  try {
    completedSinceLastAd = 0;
    interstitialReady = false;
    await AdMob.showInterstitial();
  } catch {
    // Ignore ad display errors so level progression is never blocked
  } finally {
    void prepareInterstitial();
  }
}

/** Preload a rewarded video ad for earning extra hints */
export async function prepareRewarded(): Promise<void> {
  if (!initialized || !isNativeAdMobAvailable()) return;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: REWARDED_ID,
      isTesting: IS_TESTING,
    });
    rewardedReady = true;
  } catch {
    rewardedReady = false;
  }
}

export type RewardedResult = 'rewarded' | 'dismissed' | 'unavailable';

/**
 * Shows a rewarded video ad so the player can earn extra Hints.
 * On web browsers (where native AdMob does not run), returns 'unavailable' cleanly.
 */
export async function showRewardedAdForHints(): Promise<RewardedResult> {
  if (!isNativeAdMobAvailable()) {
    return 'unavailable';
  }

  const ready = await initializeAdMob();
  if (!ready) return 'unavailable';

  if (!rewardedReady) {
    await prepareRewarded();
  }
  if (!rewardedReady) return 'unavailable';

  try {
    rewardedReady = false;
    const reward = await AdMob.showRewardVideoAd();
    return reward ? 'rewarded' : 'dismissed';
  } catch {
    return 'dismissed';
  } finally {
    void prepareRewarded();
  }
}
