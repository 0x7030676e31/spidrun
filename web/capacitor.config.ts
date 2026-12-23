import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
    appId: "com.spidrun.app",
    appName: "Spidrun",
    webDir: "dist",
    // Local builds against the Firebase emulators talk plain HTTP to them; release builds never do.
    ...(process.env.VITE_USE_EMULATORS === "true" ? { server: { cleartext: true } } : {}),
    plugins: {
        // The web layer signs in with the credential, so Firestore sees the same user on every platform.
        FirebaseAuthentication: { skipNativeAuth: true, providers: ["google.com", "github.com"] },
        // Hidden by the app once its first screen has rendered.
        SplashScreen: { launchAutoHide: false, backgroundColor: "#11171b" },
    },
};

export default config;
