import React from "react";
import {
  BanIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  HourglassIcon,
  QuestionCircleIcon,
  TimesCircleIcon,
} from "./UiIcons";

export const PaymentStatusPopup = ({
  status,
  onClose,
  presentation = "dialog",
  cheebo = false,
}: {
  status: string;
  onClose: () => void;
  /** Zintle recharge success and failure slide up from the bottom. */
  presentation?: "dialog" | "sheet";
  /** Light dialog in the Cheebo app's colors and font. */
  cheebo?: boolean;
}) => {
  const getStatusConfig = () => {
    switch (status) {
      case "SUCCESS":
        return {
          icon: <CheckCircleIcon className="h-10 w-10" />,
          iconColor: "text-green-500",
          bgColor: "bg-green-500/20",
          title: "Payment Successful!",
          message:
            "Your payment has been processed successfully. Coins have been added to your wallet.",
          buttonColor: "bg-green-500 hover:bg-green-600",
        };
      case "FAILED":
        return {
          icon: <TimesCircleIcon className="h-10 w-10" />,
          iconColor: "text-red-500",
          bgColor: "bg-red-500/20",
          title: "Payment Failed",
          message:
            "Your payment could not be processed. Please try again or contact support if the issue persists.",
          buttonColor: "bg-red-500 hover:bg-red-600",
        };
      case "CANCELLED":
        return {
          icon: <BanIcon className="h-10 w-10" />,
          iconColor: "text-orange-500",
          bgColor: "bg-orange-500/20",
          title: "Payment Cancelled",
          message:
            "The payment was cancelled. You can try again when you're ready.",
          buttonColor: "bg-orange-500 hover:bg-orange-600",
        };
      case "PENDING":
        return {
          icon: <ClockIcon className="h-10 w-10" />,
          iconColor: "text-yellow-500",
          bgColor: "bg-yellow-500/20",
          title: "Payment Pending",
          message:
            "Your payment is being processed. Please wait for confirmation. We'll notify you once it's complete.",
          buttonColor: "bg-yellow-500 hover:bg-yellow-600",
        };
      case "INITIATED":
        return {
          icon: <HourglassIcon className="h-10 w-10" />,
          iconColor: "text-blue-500",
          bgColor: "bg-blue-500/20",
          title: "Payment Initiated",
          message:
            "Your payment has been initiated. Please complete the payment process.",
          buttonColor: "bg-blue-500 hover:bg-blue-600",
        };
      case "UNKNOWN":
      default:
        return {
          icon: <QuestionCircleIcon className="h-10 w-10" />,
          iconColor: "text-gray-500",
          bgColor: "bg-gray-500/20",
          title: "Payment Status Unknown",
          message:
            "We couldn't determine the payment status. Please check your order history or contact support.",
          buttonColor: "bg-gray-500 hover:bg-gray-600",
        };
    }
  };

  const config = getStatusConfig();
  const resultSheet =
    presentation === "sheet" && (status === "SUCCESS" || status === "FAILED");

  React.useEffect(() => {
    if (!resultSheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [resultSheet]);

  if (resultSheet) {
    const success = status === "SUCCESS";
    return (
      <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/50">
        <button
          type="button"
          className="absolute inset-0"
          aria-label="Close"
          onClick={onClose}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recharge-status-title"
          className="animate-sheet-up relative z-10 w-full max-w-md rounded-t-[28px] bg-[#011735] px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 text-center"
        >
          <div className="mx-auto mb-6 h-1 w-10 rounded-full bg-white/30" aria-hidden />
          <span
            className={`mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full text-white ${
              success ? "bg-[#3DDC84]" : "bg-[#F04444]"
            }`}
            style={{
              boxShadow: success
                ? "0 0 28px rgba(61,220,132,0.55)"
                : "0 0 28px rgba(240,68,68,0.55)",
            }}
          >
            {success ? (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M5 12.5l4.2 4.2L19 7"
                  stroke="white"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M7 7l10 10M17 7L7 17"
                  stroke="white"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </span>
          <h3
            id="recharge-status-title"
            className="mt-6 text-[22px] font-medium text-white"
          >
            {success ? "Recharge Successfully" : "Recharge Failed"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="mt-8 h-12 w-full rounded-full bg-[linear-gradient(90deg,#F4486E,#FF7000)] text-[16px] font-semibold text-white"
          >
            {success ? "Got it" : "Recharge Again"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden relative animate-fade-in ${
          cheebo
            ? "border-cheebo-lav bg-white font-jakarta"
            : "border-white/10 bg-brand-surface"
        }`}
      >
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center transition-all z-10 ${
            cheebo
              ? "bg-cheebo-lav text-cheebo-purple"
              : "bg-white/10 text-white hover:bg-white/20 hover:text-red-400"
          }`}
          aria-label="Close"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>

        <div className="p-8 text-center">
          <div
            className={`w-20 h-20 ${config.bgColor} ${config.iconColor} rounded-full flex items-center justify-center mx-auto mb-6`}
          >
            {config.icon}
          </div>
          <h3
            className={`text-2xl font-bold mb-3 ${cheebo ? "text-cheebo-ink" : "text-white"}`}
          >
            {config.title}
          </h3>
          <p
            className={`mb-6 text-sm leading-relaxed ${cheebo ? "text-cheebo-muted" : "text-brand-muted"}`}
          >
            {config.message}
          </p>
          <button
            onClick={onClose}
            className={`text-white font-bold transition-all ${
              cheebo
                ? "h-12 w-full rounded-full bg-cheebo-purple"
                : `rounded-xl px-8 py-3 shadow-lg ${config.buttonColor}`
            }`}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
