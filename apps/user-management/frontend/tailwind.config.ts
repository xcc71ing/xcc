import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        canvas: "#f5f7fb",
        brand: "#3b5bdb"
      }
    }
  },
  plugins: []
} satisfies Config;

