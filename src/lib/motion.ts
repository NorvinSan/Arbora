/** CSS already honours this setting; animations started from code have to ask. */
export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
