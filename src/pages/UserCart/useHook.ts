import { useCallback, useEffect, useState } from "react";
import api from "../../api";
import type { Watch } from "../../interfaces/watch";
import { useCartStore } from "../../store/useCartStore";

interface PaymentItem {
    title: string;
    unit_price: number;
    quantity: number;
}

export const useHook = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [watches, setWatches] = useState<Watch[]>([]);
    const idsProductsInCart = useCartStore((state) => state.cart);

    const getWatches = async () => {
        setIsLoading(true);
        try {
            const response = await api.post('/watches/ids', { ids: idsProductsInCart.map(item => item.productId) });
            setWatches(response.data);
        } finally {
            setIsLoading(false);
        }
    };

    const createOrderPayment = async (items: PaymentItem[]) => {
        const response = await api.post<{ id?: string; preferenceId?: string }>(
            '/mercadopago/create_preference',
            { items },
        );
        const preferenceId = response.data.id ?? response.data.preferenceId;

        if (!preferenceId) {
            throw new Error('El servidor no devolvió el ID de la preferencia de pago.');
        }

        return preferenceId;
    };

    const confirmApprovedPayment = useCallback(async (paymentId: string) => {
        const response = await api.post<{ approved: boolean }>(
            '/mercadopago/confirm_payment',
            { paymentId },
        );
        return response.data;
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        getWatches();
    }, []);

    return {
        isLoading,
        watches,
        idsProductsInCart,
        createOrderPayment,
        confirmApprovedPayment,
    };
}