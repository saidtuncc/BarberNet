export function kurusToTL(kurus: number): number {
    return kurus / 100;
}

export function formatTL(kurus: number): string {
    return '₺' + kurusToTL(kurus).toLocaleString('tr-TR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
}

/** Parse "150" or "150,50" to kuruş */
export function parseTLInput(input: string): number {
    const cleaned = input.replace(/\s/g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100);
}
