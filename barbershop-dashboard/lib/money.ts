/**
 * Money utilities — all internal amounts are in kuruş (1 TL = 100 kuruş).
 */

/** Convert kuruş integer to TL number */
export function kurusToTL(kurus: number): number {
    return kurus / 100;
}

/** Format kuruş as Turkish Lira display string: ₺1.234,56 */
export function formatTL(kurus: number): string {
    const tl = kurus / 100;
    return new Intl.NumberFormat('tr-TR', {
        style: 'currency',
        currency: 'TRY',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(tl);
}

/** Format kuruş as compact TL string without currency symbol: 1.234,56 */
export function formatTLPlain(kurus: number): string {
    const tl = kurus / 100;
    return new Intl.NumberFormat('tr-TR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(tl);
}

/**
 * Parse a TL string (user input) to kuruş integer.
 * Accepts: "1234.56", "1.234,56", "1234,56", "1234"
 * Returns 0 for invalid input.
 */
export function tlStringToKurus(input: string): number {
    if (!input || !input.trim()) return 0;
    // Remove spaces and ₺ symbol
    let cleaned = input.replace(/[₺\s]/g, '');
    // Turkish format: 1.234,56 → remove dots, replace comma with dot
    if (cleaned.includes(',')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100);
}
