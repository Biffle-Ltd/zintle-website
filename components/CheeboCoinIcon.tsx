import { CHEEBO_COIN_SRC } from "../utils/coinStoreAssets";

/** Cheebo gold coin with the C mark. */
export function CheeboCoinIcon({ className }: { className?: string }) {
  return (
    <img
      src={CHEEBO_COIN_SRC}
      alt=""
      width={320}
      height={320}
      draggable={false}
      className={className}
    />
  );
}
