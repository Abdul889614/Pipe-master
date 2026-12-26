import { useEffect, useRef } from 'react';
import { createNativeAdFeed, isNativeAdMobAvailable } from '../game/admob';

interface NativeAdSlotProps {
  feedId: string;
  slotKey: string;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Renders a native Google AdMob slot inside native Capacitor Android/iOS builds.
 * Returns null in web browsers so no empty placeholder box appears on web.
 */
export function NativeAdSlot({ feedId, slotKey, scrollContainerRef }: NativeAdSlotProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isNative = isNativeAdMobAvailable();

  useEffect(() => {
    if (!isNative || !hostRef.current) return;

    let cancelled = false;
    let feedRef: Awaited<ReturnType<typeof createNativeAdFeed>> = null;
    const el = hostRef.current;

    void createNativeAdFeed(feedId, scrollContainerRef?.current).then((feed) => {
      if (cancelled || !feed) {
        void feed?.destroy();
        return;
      }
      feedRef = feed;
      feed.attach(slotKey, el);
    });

    return () => {
      cancelled = true;
      if (feedRef) {
        feedRef.detach(el);
        void feedRef.destroy();
      }
    };
  }, [isNative, feedId, slotKey, scrollContainerRef]);

  if (!isNative) return null;

  return (
    <div className="w-full py-1" aria-label="Advertisement">
      <div
        ref={hostRef}
        className="w-full h-[108px] rounded-2xl overflow-hidden bg-white border border-[#DCE9F7]"
      />
    </div>
  );
}
