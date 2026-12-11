'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SelectedLocation } from '@/types';

type ThemeMode = 'light' | 'dark';

interface UiStoreState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;

  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;

  locationModalOpen: boolean;
  setLocationModalOpen: (open: boolean) => void;

  selectedLocation: SelectedLocation | null;
  setSelectedLocation: (location: SelectedLocation | null) => void;
}

export const useUiStore = create<UiStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: get().theme === 'light' ? 'dark' : 'light' }),

      sidebarCollapsed: false,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

      cartDrawerOpen: false,
      setCartDrawerOpen: (cartDrawerOpen) => set({ cartDrawerOpen }),

      locationModalOpen: false,
      setLocationModalOpen: (locationModalOpen) => set({ locationModalOpen }),

      selectedLocation: null,
      setSelectedLocation: (selectedLocation) => set({ selectedLocation }),
    }),
    {
      name: 'quickora-ui-store',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
        selectedLocation: state.selectedLocation,
      }),
    }
  )
);
