import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#101828",
        muted: "#667085",
        line: "#e6eaf2",
        canvas: "#f4f6fb",
        brand: "#1d4ed8",
        navy: "#0b1220"
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 40, 0.05)",
        panel: "0 12px 32px rgba(16, 24, 40, 0.12)"
      }
    }
  },
  plugins: []
} satisfies Config;
