// Συστάσεις: what a business brought (my_referrals()). Discount tiers are decided (Project management → Τιμολόγηση)
// but not charged yet: no subscriptions exist, so only the counts and the next step are shown.
export type Referrals = { code: string; drivers12: number; drivers: number; drivers_wait: number; biz12: number; biz: number; biz_list: { name: string; counted: boolean; at: string }[] };
export const DRIVER_STEPS = [10, 25, 50];
export const BIZ_STEPS = [1, 2, 6];
export const nextStep = (n: number, steps: number[]) => steps.find((s) => s > n) ?? null;
export const driverLink = (site: string, slug: string, code: string) => `${site}/epixeiriseis/${slug}?ref=${code}`;
/** Driver sign-up credited to the business (its QR, migration 118 names it on /eggrafi). */
export const signupLink = (site: string, code: string) => `${site}/eggrafi?ref=${code}`;
export const bizLink = (site: string, code: string) => `${site}/gia-epixeiriseis?ref=${code}`;
