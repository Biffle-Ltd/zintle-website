import React from "react";
import { isCheeboApp } from "../utils/appIdFromUrl";
import { playStoreUrlForOrganisation } from "../utils/campaignPlayStore";
import { isBiffleOrganisationId } from "../utils/organisationIdFromUrl";

export const INSTALL_NUDGE_COPY =
  "across 5+ languages, install app and get first call free.";

const SCREEN_GRADIENT =
  "linear-gradient(180deg, #B44CFF 0%, #C45BFF 32%, #D478FF 62%, #E8A8FF 100%)";
const CTA_GRADIENT = "linear-gradient(90deg, #ED67FF 2.08%, #821DFC 100%)";
const COUNT_GRADIENT =
  "linear-gradient(90deg, #FFC4B0 0%, #FFE6F2 38%, #FFFFFF 52%, #E4D2FF 100%)";

const STATS = [
  {
    src: "/web-call/install-icon-languages.png",
    alt: "Languages",
    lines: ["5+", "languages"],
  },
  {
    src: "/web-call/install-icon-creators.png",
    alt: "Creators",
    lines: ["1000+", "Creators"],
  },
  {
    src: "/web-call/install-icon-call.png",
    alt: "First call",
    lines: ["1st Call", "Free"],
  },
] as const;

function Sparkle({
  className,
  size,
}: {
  className?: string;
  size: number;
}) {
  return (
    <svg
      aria-hidden
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M12 0.8C12.4 6.4 17.6 11.6 23.2 12C17.6 12.4 12.4 17.6 12 23.2C11.6 17.6 6.4 12.4 0.8 12C6.4 11.6 11.6 6.4 12 0.8Z"
        fill="white"
        fillOpacity="0.92"
      />
    </svg>
  );
}

type InstallNudgeVariant =
  | "pending"
  | "ended"
  | "unconnected"
  | "purchased"
  | "download";

function installNudgeTitle(variant: InstallNudgeVariant): string {
  switch (variant) {
    case "purchased":
      return "Install the app to start calling";
    case "pending":
      return "Payment pending";
    case "ended":
      return "Call ended";
    case "unconnected":
      return "Call didn't connect";
    case "download":
      return "Download the app";
    default: {
      const exhaustive: never = variant;
      return exhaustive;
    }
  }
}

export function WebCallInstallNudge({
  organisationId,
  variant,
  playStoreUrl: playStoreUrlOverride,
}: {
  organisationId: string;
  variant: InstallNudgeVariant;
  /** When set, this click opens that listing in the current tab. */
  playStoreUrl?: string;
}) {
  const title = installNudgeTitle(variant);

  const isBiffle = isBiffleOrganisationId(organisationId);
  const playStoreUrl =
    playStoreUrlOverride || playStoreUrlForOrganisation(organisationId);

  return (
    <div className="fixed inset-0 flex h-dvh max-h-dvh w-full min-w-0 flex-col overflow-hidden overscroll-none font-figtree text-white">
      <h1 className="sr-only">{title}</h1>
      <div
        className="absolute inset-0"
        style={{ background: SCREEN_GRADIENT }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.85) 0.85px, transparent 1.25px)",
          backgroundSize: "7px 7px",
        }}
      />

      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full min-w-0 max-w-md flex-col overflow-x-hidden">
        <div className="relative z-20 flex shrink-0 items-center justify-center gap-2 pt-[max(2.25rem,calc(env(safe-area-inset-top)+1.5rem))]">
          {isBiffle ? (
            <>
              <Sparkle
                size={16}
                className="drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]"
              />
              {isCheeboApp(organisationId) ? (
                <img
                  src="/cheebo-logo.webp"
                  alt="Cheebo"
                  width={117}
                  height={36}
                  className="brightness-0 invert"
                />
              ) : (
                <img
                  src="/web-call/biffle-wordmark.png"
                  alt="Biffle"
                  width={102}
                  height={45}
                  className="h-9 w-auto object-contain object-center"
                />
              )}
              <Sparkle
                size={14}
                className="drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]"
              />
            </>
          ) : null}
        </div>

        <div className="relative mx-auto flex min-h-0 w-full flex-1 items-center justify-center px-4">
          <div className="relative mx-auto flex aspect-square h-[clamp(14.4rem,43.2svh,18rem)] w-auto max-w-full items-center justify-center">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-[4%] rounded-[50%] opacity-80"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(255,220,255,0.5) 0%, rgba(196,91,255,0) 70%)",
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-[2%] rotate-[-16deg] rounded-[50%] border border-white/35"
            />
            <Sparkle
              size={16}
              className="absolute right-[6%] top-[4%] drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]"
            />
            <img
              src="/web-call/install-hero.webp"
              alt=""
              width={242}
              height={328}
              fetchPriority="high"
              decoding="async"
              className="relative z-1 h-full w-auto max-h-full object-contain object-center"
            />
            <Sparkle
              size={14}
              className="absolute bottom-[10%] left-[4%] z-2 drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]"
            />
            <Sparkle
              size={18}
              className="absolute bottom-[2%] right-[6%] z-2 drop-shadow-[0_0_8px_rgba(255,255,255,0.75)]"
            />
          </div>
        </div>

        <div className="relative z-10 mt-1 flex w-full min-w-0 shrink-0 flex-col items-center px-5 text-center">
          <p className="text-[clamp(22px,7vw,36px)] font-extrabold leading-none tracking-tight">
            Explore
          </p>
          <p
            className="bg-clip-text text-[clamp(40px,13vw,68px)] font-extrabold leading-[0.88] tracking-tight text-transparent"
            style={{ backgroundImage: COUNT_GRADIENT }}
          >
            1000+
          </p>
          <p className="text-[clamp(20px,6.5vw,32px)] font-extrabold leading-none tracking-tight">
            more creators
          </p>
          <p className="mt-2 w-full max-w-72 rounded-full bg-white/18 px-4 py-2 text-[13px] font-medium leading-snug text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)] backdrop-blur-[2px]">
            {variant === "download"
              ? "Install the app and start your free trial."
              : INSTALL_NUDGE_COPY}
          </p>
        </div>

        <div className="flex w-full min-w-0 shrink-0 items-start justify-between gap-2 px-4 py-4">
          <div className="mx-auto flex w-full min-w-0 max-w-80 items-start justify-between gap-2">
            {STATS.map((stat) => (
              <div
                key={stat.alt}
                className="flex min-w-0 flex-1 flex-col items-center gap-2.5"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/75 bg-white/10 sm:h-14 sm:w-14">
                  <img
                    src={stat.src}
                    alt=""
                    className="h-7 w-7 object-contain brightness-0 invert"
                  />
                </div>
                <p className="text-[12px] font-semibold leading-tight text-white">
                  {variant === "download" && stat.alt === "First call"
                    ? "Free"
                    : stat.lines[0]}
                  <br />
                  {variant === "download" && stat.alt === "First call"
                    ? "trial"
                    : stat.lines[1]}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full shrink-0 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <a
            href={playStoreUrl}
            {...(playStoreUrlOverride
              ? {}
              : { target: "_blank", rel: "noopener noreferrer" })}
            className="flex h-14 w-full items-center justify-center rounded-full text-[16px] font-semibold text-white shadow-[0_12px_28px_rgba(126,34,206,0.38)] transition-opacity duration-150 active:opacity-60"
            style={{ background: CTA_GRADIENT }}
          >
            Install App Now
          </a>
        </div>
      </div>
    </div>
  );
}
