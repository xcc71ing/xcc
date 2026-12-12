import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        portal: "#1677ff",
        shell: "#f4f6fa"
      }
    }
  },
  plugins: []
} satisfies Config;

