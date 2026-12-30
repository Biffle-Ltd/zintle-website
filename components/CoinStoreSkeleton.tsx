import React from "react";
import { isCheeboApp } from "../utils/appIdFromUrl";
import { BIFFLE_ORGANISATION_ID } from "../utils/organisationIdFromUrl";
import { WebviewSkeletonHtml } from "./WebviewSkeletonHtml";

type CoinStoreSkeletonProps = {
  isBiffle: boolean;
  quickRecharge?: boolean;
};

export function CoinStoreSkeleton({
  isBiffle,
  quickRecharge = false,
}: CoinStoreSkeletonProps) {
  return (
    <WebviewSkeletonHtml
      html={
        window.__ZNW?.coinsSkeletonHtml({
          biffle: isBiffle,
          cheebo: isBiffle && isCheeboApp(BIFFLE_ORGANISATION_ID),
          qr: quickRecharge,
        }) ?? ""
      }
    />
  );
}
