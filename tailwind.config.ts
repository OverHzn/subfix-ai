import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,js,jsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#05060B",
          900: "#0A0D17",
          800: "#0F1424",
          700: "#161C32",
          600: "#1F2740",
          500: "#2A3454",
        },
        neon: {
          green: "#39FFB0",
          blue: "#39B6FF",
          cyan: "#33E1ED",
          violet: "#A78BFA",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Inter", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(57,255,176,0.15), 0 8px 40px -12px rgba(57,255,176,0.45)",
        glowBlue: "0 0 0 1px rgba(57,182,255,0.15), 0 8px 40px -12px rgba(57,182,255,0.45)",
      },
      backgroundImage: {
        "grid-fade":
          "radial-gradient(1200px circle at 0% 0%, rgba(57,255,176,0.08), transparent 40%), radial-gradient(1200px circle at 100% 0%, rgba(57,182,255,0.08), transparent 40%)",
      },
    },
  },
  plugins: [],
};

export default config;
