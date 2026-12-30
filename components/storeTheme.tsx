import React, { createContext, useContext } from "react";
import {
  BIFFLE_BANNER_COIN_LEFT_SRC,
  BIFFLE_BANNER_COIN_RIGHT_SRC,
  CHEEBO_COIN_SRC,
} from "../utils/coinStoreAssets";
import { BiffleCoinIcon } from "./BiffleCoinIcon";
import { CheeboCoinIcon } from "./CheeboCoinIcon";

export type StorePackTone = "weekly" | "exclusive" | "top";

/**
 * Colors, type and coin art of the store that Biffle and Cheebo share.
 * The loading skeleton in znw-boot.js repeats the page, banner, row and pill
 * colors: change them there too.
 */
export type StoreTheme = {
  CoinIcon: React.ComponentType<{ className?: string }>;
  BannerCoins: React.ComponentType;
  page: string;
  /** Fade above the pinned "See More Plans" button. Matches `page`. */
  footerFade: string;
  heading: string;
  sectionTitle: string;
  mutedText: string;
  balance: string;
  balanceText: string;
  banner: string;
  bannerDiscount: string;
  bannerPrice: string;
  bannerTimer: string;
  row: Record<StorePackTone, string>;
  pill: Record<StorePackTone, string>;
  rowText: string;
  rowDiscount: string;
  rowHighlight: string;
  /** Cover on a card while its payment opens. Unset keeps the shared navy. */
  busyOverlay?: string;
};

function BiffleBannerCoins() {
  return (
    <>
      <img
        src={BIFFLE_BANNER_COIN_LEFT_SRC}
        alt=""
        width={98}
        height={100}
        draggable={false}
        className="pointer-events-none absolute -bottom-1 -left-8 h-[108px] w-auto max-w-none"
      />
      <img
        src={BIFFLE_BANNER_COIN_RIGHT_SRC}
        alt=""
        width={104}
        height={100}
        draggable={false}
        className="pointer-events-none absolute -bottom-1 -right-8 h-[108px] w-auto max-w-none"
      />
    </>
  );
}

/** One file drawn four times: a smaller coin behind a larger one on each side. */
function CheeboBannerCoins() {
  const coin = (className: string) => (
    <img
      src={CHEEBO_COIN_SRC}
      alt=""
      width={320}
      height={320}
      draggable={false}
      className={`pointer-events-none absolute max-w-none ${className}`}
    />
  );
  return (
    <>
      {coin("-left-3 top-2.5 h-11 w-11 -rotate-[24deg] brightness-[0.82]")}
      {coin("-bottom-2.5 -left-7 h-[72px] w-[72px] -rotate-12")}
      {coin("-right-3 top-2.5 h-11 w-11 rotate-[24deg] brightness-[0.82]")}
      {coin("-bottom-2.5 -right-7 h-[72px] w-[72px] rotate-12")}
    </>
  );
}

const BIFFLE_STORE_THEME: StoreTheme = {
  CoinIcon: BiffleCoinIcon,
  BannerCoins: BiffleBannerCoins,
  page: "bg-white",
  footerFade: "from-white",
  heading: "font-semibold text-[#111827]",
  sectionTitle: "text-[16px] font-semibold leading-5 text-[#1F2937]",
  mutedText: "text-[#6B7280]",
  balance: "border-[#D1D5DB]",
  balanceText: "font-semibold text-[#1F2937]",
  banner:
    "rounded-[10px] bg-[linear-gradient(168.54deg,#CB03D7_29.75%,#FF9137_80.259%)] px-14 font-figtree",
  bannerDiscount: "text-[#FFE08A]",
  bannerPrice:
    "bg-white text-[#9D174D] shadow-[0_4px_12px_rgba(80,0,40,0.18)]",
  bannerTimer: "bg-[#1A1208]/55",
  row: {
    weekly: "bg-[#E7F6EC]",
    exclusive: "bg-[#FFF6F1]",
    top: "bg-[#F4F1EC]",
  },
  pill: {
    weekly: "bg-[#22C55E] text-white",
    exclusive: "bg-[#4C1D6B] text-white",
    top: "bg-[#E6E1D8] text-[#3F3A34]",
  },
  rowText: "text-[#1F2937]",
  rowDiscount: "bg-[#FEE2E2] text-[#B91C1C]",
  rowHighlight: "ring-2 ring-[#7C3AED]",
};

const CHEEBO_STORE_THEME: StoreTheme = {
  CoinIcon: CheeboCoinIcon,
  BannerCoins: CheeboBannerCoins,
  page: "bg-cheebo-cream bg-[linear-gradient(180deg,#E6DBFF_0,#FAF7F0_220px)] font-jakarta",
  footerFade: "from-cheebo-cream",
  heading: "font-bold text-cheebo-ink",
  sectionTitle: "text-[18px] font-bold leading-6 text-cheebo-ink",
  mutedText: "text-cheebo-muted",
  balance: "border-cheebo-lav bg-white",
  balanceText: "font-bold text-cheebo-ink",
  banner:
    "rounded-[20px] bg-[linear-gradient(180deg,#6334DA_0%,#20182A_100%)] px-9 shadow-[0_10px_24px_rgba(99,52,218,0.24)]",
  bannerDiscount: "text-cheebo-lime",
  bannerPrice: "bg-cheebo-lime text-cheebo-ink",
  bannerTimer: "bg-white/15",
  row: {
    weekly: "border border-cheebo-lime bg-[#F3FBDD]",
    exclusive: "border border-cheebo-lav bg-white",
    top: "border border-cheebo-ink/8 bg-white",
  },
  pill: {
    weekly: "bg-cheebo-ink text-cheebo-lime",
    exclusive: "bg-cheebo-purple text-white",
    top: "bg-cheebo-lav text-cheebo-purple",
  },
  rowText: "text-cheebo-ink",
  rowDiscount: "bg-cheebo-pink text-cheebo-ink",
  rowHighlight: "ring-2 ring-cheebo-purple",
  busyOverlay: "bg-cheebo-ink/70",
};

const StoreThemeContext = createContext<StoreTheme>(BIFFLE_STORE_THEME);

/** Without a provider the store is Biffle's, as in the web call campaign. */
export function StoreThemeProvider({
  cheebo,
  children,
}: {
  cheebo: boolean;
  children: React.ReactNode;
}) {
  return (
    <StoreThemeContext.Provider
      value={cheebo ? CHEEBO_STORE_THEME : BIFFLE_STORE_THEME}
    >
      {children}
    </StoreThemeContext.Provider>
  );
}

export const useStoreTheme = () => useContext(StoreThemeContext);
