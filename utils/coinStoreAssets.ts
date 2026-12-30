import balanceCoin from "../assets/inline/zintle-balance-coin.webp?inline";
import chevronsRight from "../assets/inline/chevrons-right.svg?inline";

/**
 * The Zintle app reloads every file each time the coin store opens, so small
 * images are part of the bundle instead of separate requests.
 */
export const ZINTLE_BALANCE_COIN_SRC = balanceCoin;
export const ZINTLE_CHEVRONS_RIGHT_SRC = chevronsRight;
/**
 * Files below are served from public/coin-store, some preloaded in znw-boot.js.
 * vercel.json caches them for 30 days: rename the file or bump `?v=` to change one.
 */
export const ZINTLE_TRIAL_BANNER_SRC = "/coin-store/trial-banner-bg.webp";
/** Coin clusters exported from the Biffle intro banner in Figma. */
export const BIFFLE_INTRO_COIN_LEFT_SRC = "/coin-store/intro/coin-left.svg";
export const BIFFLE_INTRO_COIN_RIGHT_SRC = "/coin-store/intro/coin-right.svg?v=2";
/** Same clusters, uncropped, for the taller highlighted-pack banner. */
export const BIFFLE_BANNER_COIN_LEFT_SRC = "/coin-store/intro/banner-coin-left.svg";
export const BIFFLE_BANNER_COIN_RIGHT_SRC = "/coin-store/intro/banner-coin-right.svg";
/** Cheebo's icons and banner share this file, so no other app downloads it. */
export const CHEEBO_COIN_SRC = "/coin-store/cheebo-coin.webp";
export const ZINTLE_HELP_ICON_SRC = "/coin-store/help-octagon.svg";
export const ZINTLE_CHEVRON_SRC = "/coin-store/chevron-right.svg";
