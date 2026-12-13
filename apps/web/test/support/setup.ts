// Screen tests check end states, so they run as if the user asked for reduced motion.
// Tests about motion stub matchMedia themselves.
Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: query.includes("reduce"), media: query }),
});
