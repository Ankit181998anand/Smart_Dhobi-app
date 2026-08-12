/**
 * Calculates item price with provider commission rate added.
 * @param basePrice Base price of the service set by the dhobi/provider
 * @param commissionRate Provider's commission rate percentage (e.g. 15 for 15%)
 * @returns Final calculated price including commission exact decimal without integer rounding (e.g. 10 + 15% = 11.5)
 */
export const calculatePriceWithCommission = (basePrice: number, commissionRate: number = 0): number => {
    if (!basePrice || isNaN(basePrice)) return 0;
    const rate = Number(commissionRate) || 0;
    if (rate <= 0) return basePrice;
    const total = basePrice + (basePrice * rate / 100);
    return Number(total.toFixed(2));
};
