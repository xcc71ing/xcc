import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#173f35",
        leaf: "#2c8a6c",
        cream: "#f7f4ed"
      }
    }
  },
  plugins: []
} satisfies Config;

