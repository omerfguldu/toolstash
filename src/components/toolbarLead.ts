import { createContext, type ReactNode } from "react";

/** What the shell puts at the start of a tool's toolbar: the sidebar buttons and the tool's name */
export const ToolbarLead = createContext<ReactNode>(null);
