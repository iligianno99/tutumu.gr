// Browsers inside other apps (Facebook, Instagram, Messenger, Viber, TikTok…). Google refuses sign-in there
// («disallowed_useragent»), so the sign-in pages send these visitors to the phone's own browser first.
export function inAppBrowser(ua: string): string | null {
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(ua)) return /Messenger|FBAN\/Messenger|Orca/i.test(ua) ? "Messenger" : "Facebook";
  if (/Viber/i.test(ua)) return "Viber";
  if (/musical_ly|TikTok|BytedanceWebview/i.test(ua)) return "TikTok";
  if (/LinkedInApp/i.test(ua)) return "LinkedIn";
  if (/Snapchat/i.test(ua)) return "Snapchat";
  if (/MicroMessenger|\bLine\//i.test(ua)) return "εφαρμογή";
  if (/Android.*; wv\)/i.test(ua)) return "εφαρμογή";
  return null;
}
