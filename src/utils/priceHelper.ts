export const calculatePriceWithCommission = (basePrice: number, commissionRate: number = 0): number => {
    if (!basePrice || isNaN(basePrice)) return 0;
    const rate = Number(commissionRate) || 0;
    if (rate <= 0) return basePrice;
    const total = basePrice + (basePrice * rate / 100);
    return Number(total.toFixed(2));
};
