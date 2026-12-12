import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#101828",
        ember: "#f79009",
        mist: "#eef2f8"
      }
    }
  },
  plugins: []
} satisfies Config;

