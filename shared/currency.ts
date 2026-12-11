/** Convert USD to CRC using the Hacienda compra rate, rounded to cents. */
export function convertUsdToCrc(amountUsd: number, crcPerUsd: number): number | null {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) return null;
  if (!Number.isFinite(crcPerUsd) || crcPerUsd <= 0) return null;
  return Number((amountUsd * crcPerUsd).toFixed(2));
}
