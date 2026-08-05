import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Cartographic Atlas & Index Catalog Palette
        paper: {
          DEFAULT: "#E8E6DE", // cool muted stone
          surface: "#DFDCD3", // index card elevated background
          hover: "#D5D1C5",   // interactive item hover
          active: "#CBC6B8",
        },
        ink: {
          DEFAULT: "#1B2430", // near-black blue text & line work
          muted: "#4A5568",   // secondary copy / coordinate labels
          light: "#718096",   // subtle annotations
        },
        verdigris: {
          DEFAULT: "#4C7A73", // aged-copper active connection accent
          hover: "#3B615B",
          light: "#6E9C95",
        },
        rust: {
          DEFAULT: "#B5651D", // stale/cold relationship warning
          hover: "#965215",
          light: "#D4823A",
        },
        rule: {
          DEFAULT: "#A9A398", // chart grid lines & border dividers
          muted: "#C5C0B6",   // faint grid ticks
        },

        // Backwards compatibility mappings mapped to cartographic tokens
        brand: {
          50: "#f0f4f3",
          100: "#d9e5e3",
          200: "#b5cdc8",
          300: "#8fb1ab",
          400: "#6e9c95",
          500: "#4C7A73", // verdigris
          600: "#3b615b",
          700: "#2d4b46",
          800: "#213632",
          900: "#182624",
          950: "#0c1513",
        },
        surface: {
          0: "#E8E6DE",
          50: "#DFDCD3",
          100: "#DFDCD3",
          200: "#D5D1C5",
          300: "#CBC6B8",
          400: "#A9A398",
          500: "#4A5568",
        },
        warning: {
          400: "#d4823a",
          500: "#B5651D",
          600: "#965215",
        },
      },
      fontFamily: {
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "Menlo", "Courier New", "monospace"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(27, 36, 48, 0.08), 0 1px 2px rgba(27, 36, 48, 0.04)",
        catalog: "2px 2px 0px #A9A398",
        "catalog-active": "3px 3px 0px #1B2430",
      },
      animation: {
        "settle-in": "settleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        settleIn: {
          "0%": { opacity: "0", transform: "scale(0.98) translateY(4px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
