"use client";

import { createContext, useContext } from "react";

/** What the shell shares with <PageHeader>: the notification bell's settings. */
export const PanelChromeContext = createContext({ pushTopics: undefined, pushSetupHint: false });
export const usePanelChrome = () => useContext(PanelChromeContext);
