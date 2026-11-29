/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // PyaarePets design tokens (provisional; see docs/09_UI_UX_GUIDELINES.md)
      colors: {
        brand: {
          50: "#fff5ef",
          100: "#ffe6d6",
          200: "#ffc9a9",
          300: "#ffa271",
          400: "#fb7a43",
          500: "#f05d23",
          600: "#d6461a",
          700: "#b13617",
          800: "#8c2d18",
          900: "#712817",
        },
        ink: { 100: "#ece9f1", 300: "#b9b4c4", 500: "#6b6678", 700: "#3d3949", 900: "#1d1a26" },
        cream: "#fffaf5",
        success: "#0f7b5f",
        danger: "#c0362c",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "Noto Sans",
          "Noto Sans Gujarati",
          "Noto Sans Devanagari",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgb(29 26 38 / 0.04), 0 8px 24px -8px rgb(29 26 38 / 0.12)",
      },
    },
  },
  plugins: [],
};
