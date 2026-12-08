import { createContext } from 'react';

/** Grid rows can host accessible field descriptions outside narrow cells. */
export const FieldHintTargetContext = createContext<HTMLElement | null>(null);
