'use client';

import { createContext } from 'react';

/** True when any modal/overlay (stats, categories, settings) is open. */
export const OverlayContext = createContext<boolean>(false);
