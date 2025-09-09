// src/lib/store-provider.tsx
'use client'

import { createContext, ReactNode, useContext, useRef } from "react";
import { useStore } from "zustand/react";

export function createStoreProvider<StoreApi, Store>(
    createStore: () => StoreApi,
    displayName: string
) {
    const StoreContext = createContext<StoreApi | undefined>(undefined);
    StoreContext.displayName = `${displayName}Context`;

    const StoreProvider = ({ children }: { children: ReactNode }) => {
        const storeRef = useRef<StoreApi | null>(null);
        if (storeRef.current === null) {
            storeRef.current = createStore();
        }
        return (
            <StoreContext.Provider value={storeRef.current}>
                {children}
                </StoreContext.Provider>
        );
    };
    StoreProvider.displayName = `${displayName}Provider`;

    const useStoreHook = <T,>(selector: (store: Store) => T): T => {
        const context = useContext(StoreContext);

        if (!context) {
            throw new Error(`use${displayName}Store must be used within a ${displayName}Provider`);
        }
        // @ts-ignore
        return useStore(context, selector);
    };

    return {
        StoreProvider,
        useStore: useStoreHook,
        StoreContext
    };
}