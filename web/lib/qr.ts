import "server-only";
import QRCode from "qrcode";

// QR code as an inline SVG string (dark modules only, no margin), for printed flyers and cards.
export const qrSvg = (text: string) => QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#15132b", light: "#ffffff" } });

// The short link the flyer's QR code points to (the redirect in next.config.ts adds the utm tags).
export const FLYER_LINK = "https://tutumu.gr/f";
