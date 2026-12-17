import { Service } from '../types';
import { providerService } from '../services/providerService';

export const calculatePriceWithCommission = (basePrice: number, commissionRate: number = 0): number => {
    if (!basePrice || isNaN(basePrice)) return 0;
    const rate = Number(commissionRate) || 0;
    if (rate <= 0) return basePrice;
    const total = basePrice + (basePrice * rate / 100);
    return Number(total.toFixed(2));
};

export const getItemUnitPrice = (item: any, userRole?: string): number => {
    if (!item) return 0;
    const isDhobi = userRole === 'dhobi';
    const candidates = isDhobi
        ? [
            item.dhobiPrice,
            item.dealerPrice,
            item.rate,
            item.unitPrice,
            item.servicePrice,
            item.cost,
            item.pricePerUnit,
            item.price,
            item.customerPrice
        ]
        : [
            item.customerPrice,
            item.price,
            item.unitPrice,
            item.servicePrice,
            item.pricePerUnit,
            item.dhobiPrice,
            item.dealerPrice,
            item.rate,
            item.cost
        ];
    for (const val of candidates) {
        if (val !== undefined && val !== null && val !== '' && !isNaN(Number(val)) && Number(val) > 0) {
            return Number(val);
        }
    }
    return 0;
};

export const getItemTotalPrice = (item: any, userRole?: string): number => {
    if (!item) return 0;
    const isDhobi = userRole === 'dhobi';
    if (isDhobi) {
        if (item.totalDhobiPrice !== undefined && item.totalDhobiPrice !== null && item.totalDhobiPrice !== '' && !isNaN(Number(item.totalDhobiPrice)) && Number(item.totalDhobiPrice) > 0) {
            return Number(item.totalDhobiPrice);
        }
    } else {
        if (item.totalCustomerPrice !== undefined && item.totalCustomerPrice !== null && item.totalCustomerPrice !== '' && !isNaN(Number(item.totalCustomerPrice)) && Number(item.totalCustomerPrice) > 0) {
            return Number(item.totalCustomerPrice);
        }
    }
    if (item.totalPrice !== undefined && item.totalPrice !== null && item.totalPrice !== '' && !isNaN(Number(item.totalPrice)) && Number(item.totalPrice) > 0) {
        return Number(item.totalPrice);
    }
    if (item.total !== undefined && item.total !== null && item.total !== '' && !isNaN(Number(item.total)) && Number(item.total) > 0) {
        return Number(item.total);
    }
    if (item.itemTotal !== undefined && item.itemTotal !== null && item.itemTotal !== '' && !isNaN(Number(item.itemTotal)) && Number(item.itemTotal) > 0) {
        return Number(item.itemTotal);
    }
    if (item.totalDhobiPrice !== undefined && item.totalDhobiPrice !== null && item.totalDhobiPrice !== '' && !isNaN(Number(item.totalDhobiPrice)) && Number(item.totalDhobiPrice) > 0) {
        return Number(item.totalDhobiPrice);
    }
    if (item.totalCustomerPrice !== undefined && item.totalCustomerPrice !== null && item.totalCustomerPrice !== '' && !isNaN(Number(item.totalCustomerPrice)) && Number(item.totalCustomerPrice) > 0) {
        return Number(item.totalCustomerPrice);
    }

    const qty = Number(item.quantity) || 1;
    const unitPrice = getItemUnitPrice(item, userRole);
    return Number((unitPrice * qty).toFixed(2));
};

export const getOrderTotalAmount = (order: any, userRole?: string): number => {
    if (!order) return 0;
    const isDhobi = userRole === 'dhobi';
    const candidates = isDhobi
        ? [
            order.dhobiAmount,
            order.amount,
            order.totalAmount,
            order.totalPrice,
            order.subtotal,
            order.total,
            order.customerAmount,
            order.finalAmount,
            order.payableAmount,
            order.orderTotal,
            order.paymentDetails?.amount,
            order.paymentDetails?.totalAmount,
            order.payment?.amount,
            order.payment?.totalAmount
        ]
        : [
            order.customerAmount,
            order.amount,
            order.totalAmount,
            order.totalPrice,
            order.subtotal,
            order.total,
            order.finalAmount,
            order.payableAmount,
            order.orderTotal,
            order.dhobiAmount,
            order.paymentDetails?.amount,
            order.paymentDetails?.totalAmount,
            order.payment?.amount,
            order.payment?.totalAmount
        ];

    for (const val of candidates) {
        if (val !== undefined && val !== null && val !== '' && !isNaN(Number(val)) && Number(val) > 0) {
            return Number(val);
        }
    }

    const servicesList = order.services || order.items;
    if (Array.isArray(servicesList) && servicesList.length > 0) {
        const sum = servicesList.reduce((acc: number, item: any) => acc + getItemTotalPrice(item, userRole), 0);
        if (sum > 0) return Number(sum.toFixed(2));
    }

    for (const val of candidates) {
        if (val !== undefined && val !== null && val !== '' && !isNaN(Number(val))) {
            return Number(val);
        }
    }

    return 0;
};

const providerProfileCache = new Map<string, any>();

const CATEGORY_DEFAULT_PRICE: Record<string, number> = {
    ironing: 20,
    iron: 20,
    wash: 20,
    laundry: 30,
    'wash & iron': 35,
    'wash and iron': 35,
    'dry cleaning': 80,
    'dry clean': 80,
    shoes: 120,
    curtains: 90,
    general: 20
};

export const enrichOrderWithPrices = async (order: any, userRole?: string): Promise<any> => {
    if (!order) return order;
    // Guide Sections 2.2 & 4.5: Rider detail hides financial totals and per-service prices;
    // never derive the amount to collect from service prices on the rider device.
    if (userRole === 'rider') {
        return order;
    }

    const clonedOrder = { ...order };
    const servicesList = clonedOrder.services || clonedOrder.items;
    const isDhobi = userRole === 'dhobi';

    const hasMissingPrices = !Array.isArray(servicesList) || servicesList.length === 0 ||
        servicesList.some((it: any) => getItemUnitPrice(it, userRole) <= 0);

    let providerId = '';
    if (typeof clonedOrder.providerId === 'object' && clonedOrder.providerId) {
        providerId = clonedOrder.providerId._id || clonedOrder.providerId.id || '';
    } else if (typeof clonedOrder.providerId === 'string') {
        providerId = clonedOrder.providerId;
    } else if (typeof clonedOrder.dhobiId === 'string') {
        providerId = clonedOrder.dhobiId;
    }

    let providerData: any = null;
    if (hasMissingPrices) {
        if (typeof clonedOrder.providerId === 'object' && Array.isArray(clonedOrder.providerId?.services) && clonedOrder.providerId.services.length > 0) {
            providerData = clonedOrder.providerId;
        } else if (providerId && providerProfileCache.has(providerId)) {
            providerData = providerProfileCache.get(providerId);
        } else {
            if (providerId) {
                try {
                    const res = await providerService.getProfile(providerId);
                    const pData = res?.data || res?.provider || res;
                    if (pData && Array.isArray(pData.services) && pData.services.length > 0) {
                        providerData = pData;
                        providerProfileCache.set(providerId, pData);
                    }
                } catch (err) {
                    console.log("[PRICE HELPER] Could not fetch provider profile for price resolution:", err);
                }
            }
            if (!providerData || !Array.isArray(providerData.services) || providerData.services.length === 0) {
                try {
                    const allRes = await providerService.getAll({ limit: 100 });
                    const pList = allRes?.data || allRes?.providers || [];
                    if (Array.isArray(pList)) {
                        for (const p of pList) {
                            const pAny = p as any;
                            if (pAny?._id) providerProfileCache.set(pAny._id, pAny);
                            if (pAny?.id) providerProfileCache.set(pAny.id, pAny);
                            if (pAny?.userId?._id) providerProfileCache.set(pAny.userId._id, pAny);
                            if (typeof pAny?.userId === 'string') providerProfileCache.set(pAny.userId, pAny);
                        }
                        if (providerId && providerProfileCache.has(providerId)) {
                            providerData = providerProfileCache.get(providerId);
                        } else if (pList.length > 0) {
                            providerData = pList[0];
                        }
                    }
                } catch (allErr) {
                    console.log("[PRICE HELPER] Could not fetch all providers:", allErr);
                }
            }
        }
    }

    const providerServices: Service[] = providerData?.services || [];
    const providerPricing: Record<string, number> = providerData?.pricing || {};
    const commissionRate: number = Number(clonedOrder.providerId?.commissionRate ?? providerData?.commissionRate ?? 15);

    if (Array.isArray(servicesList) && servicesList.length > 0) {
        const enrichedServices = servicesList.map((item: any) => {
            const enrichedItem = { ...item };
            let unitPrice = getItemUnitPrice(enrichedItem, userRole);
            let dhobiPrice = enrichedItem.dhobiPrice ? Number(enrichedItem.dhobiPrice) : 0;
            let customerPrice = enrichedItem.customerPrice ? Number(enrichedItem.customerPrice) : 0;

            if (unitPrice <= 0) {
                const normName = String(enrichedItem.name || '').trim().toLowerCase();
                const normCat = String(enrichedItem.category || '').trim().toLowerCase();
                const itemId = String(enrichedItem.serviceId || enrichedItem._id || '');

                let matchedService: any = null;
                if (itemId) {
                    matchedService = providerServices.find(s => s._id === itemId);
                }
                if (!matchedService && normName && normCat) {
                    matchedService = providerServices.find(s =>
                        s.name?.trim().toLowerCase() === normName &&
                        s.category?.trim().toLowerCase() === normCat
                    );
                }
                if (!matchedService && normName) {
                    matchedService = providerServices.find(s =>
                        s.name?.trim().toLowerCase() === normName
                    );
                }

                let basePrice = 0;
                if (matchedService) {
                    basePrice = Number(matchedService.price || matchedService.dhobiPrice || matchedService.rate || 0);
                } else if (normName && providerPricing[normName]) {
                    basePrice = Number(providerPricing[normName]);
                } else {
                    basePrice = CATEGORY_DEFAULT_PRICE[normCat] || CATEGORY_DEFAULT_PRICE.general;
                }

                dhobiPrice = basePrice;
                customerPrice = calculatePriceWithCommission(basePrice, commissionRate);
                unitPrice = isDhobi ? dhobiPrice : customerPrice;
            } else {
                if (!dhobiPrice) {
                    dhobiPrice = enrichedItem.dealerPrice ? Number(enrichedItem.dealerPrice) : unitPrice;
                }
                if (!customerPrice) {
                    customerPrice = enrichedItem.price
                        ? Number(enrichedItem.price)
                        : calculatePriceWithCommission(dhobiPrice || unitPrice, commissionRate);
                }
            }

            const qty = Number(enrichedItem.quantity) || 1;
            const chosenUnit = isDhobi ? (dhobiPrice || unitPrice) : (customerPrice || unitPrice);
            const totalDhobi = enrichedItem.totalDhobiPrice ? Number(enrichedItem.totalDhobiPrice) : Number(((dhobiPrice || chosenUnit) * qty).toFixed(2));
            const totalCustomer = enrichedItem.totalCustomerPrice ? Number(enrichedItem.totalCustomerPrice) : Number(((customerPrice || chosenUnit) * qty).toFixed(2));
            const total = isDhobi ? totalDhobi : totalCustomer;

            enrichedItem.price = chosenUnit;
            enrichedItem.unitPrice = chosenUnit;
            enrichedItem.dhobiPrice = dhobiPrice || chosenUnit;
            enrichedItem.customerPrice = customerPrice || chosenUnit;
            enrichedItem.totalPrice = total;
            enrichedItem.totalDhobiPrice = totalDhobi;
            enrichedItem.totalCustomerPrice = totalCustomer;

            return enrichedItem;
        });

        clonedOrder.services = enrichedServices;
        if (clonedOrder.items) {
            clonedOrder.items = enrichedServices;
        }

        const calculatedCustomerTotal = enrichedServices.reduce((acc, it) => acc + (Number(it.totalCustomerPrice || it.totalPrice) || 0), 0);
        const calculatedDhobiTotal = enrichedServices.reduce((acc, it) => acc + (Number(it.totalDhobiPrice || it.totalPrice) || 0), 0);

        if (isDhobi) {
            clonedOrder.dhobiAmount = Number(clonedOrder.dhobiAmount) || calculatedDhobiTotal;
            clonedOrder.amount = clonedOrder.dhobiAmount;
            clonedOrder.totalAmount = clonedOrder.dhobiAmount;
            clonedOrder.totalPrice = clonedOrder.dhobiAmount;
            clonedOrder.customerAmount = calculatedCustomerTotal;
        } else {
            clonedOrder.customerAmount = Number(clonedOrder.customerAmount) || Number(clonedOrder.amount) || calculatedCustomerTotal;
            clonedOrder.amount = clonedOrder.customerAmount;
            clonedOrder.totalAmount = clonedOrder.customerAmount;
            clonedOrder.totalPrice = clonedOrder.customerAmount;
            clonedOrder.dhobiAmount = Number(clonedOrder.dhobiAmount) || calculatedDhobiTotal;
        }
    } else {
        const fallbackTotal = getOrderTotalAmount(clonedOrder, userRole);
        if (!clonedOrder.amount || isNaN(Number(clonedOrder.amount))) {
            clonedOrder.amount = fallbackTotal;
        }
        if (!clonedOrder.totalAmount || isNaN(Number(clonedOrder.totalAmount))) {
            clonedOrder.totalAmount = fallbackTotal;
        }
    }

    return clonedOrder;
};

export const enrichOrdersListWithPrices = async (orders: any[], userRole?: string): Promise<any[]> => {
    if (!Array.isArray(orders) || orders.length === 0) return [];
    return Promise.all(orders.map(o => enrichOrderWithPrices(o, userRole)));
};
