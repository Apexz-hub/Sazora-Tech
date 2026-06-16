import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#16181D",
        surface: "#20242C",
        surfaceHover: "#2A303B",
        accent: "#D97706",
        text: "#F3F4F6",
        textMuted: "#9CA3AF",
        border: "rgba(243, 244, 246, 0.10)",
      },
      boxShadow: {
        soft: "0 10px 30px rgba(0, 0, 0, 0.35)",
        subtle: "0 8px 22px rgba(0, 0, 0, 0.30)",
      },
      animation: {
        "fade-up": "fade-up 400ms ease-out both",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;

