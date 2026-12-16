/** @type {import('tailwindcss').Config} */
// Design tokens from design v3.1 (docs/09_UI_UX_GUIDELINES.md). Colours are CSS variables
// (src/index.css) so light and dark themes share one set of class names.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        page: v("surface-page"),
        card: v("surface-card"),
        sunken: v("surface-sunken"),
        line: v("border-subtle"),
        "line-strong": v("border-strong"),
        ink: { DEFAULT: v("text-primary"), muted: v("text-muted") },
        brand: { DEFAULT: v("brand"), deep: v("brand-deep"), text: v("brand-text"), tint: v("brand-tint"), on: v("on-brand") },
        accent: { DEFAULT: v("accent"), text: v("accent-text"), tint: v("accent-tint") },
        success: { DEFAULT: v("success"), tint: v("success-tint") },
        warning: { DEFAULT: v("warning"), tint: v("warning-tint") },
        danger: { DEFAULT: v("danger"), tint: v("danger-tint") },
        info: { DEFAULT: v("info"), tint: v("info-tint") },
        scrim: v("scrim"),
      },
      fontFamily: {
        sans: ["Figtree", "Noto Sans Gujarati", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      borderRadius: { sm: "6px", md: "8px", lg: "12px", xl: "10px" },
      boxShadow: {
        card: "0 1px 2px rgb(22 35 58 / 0.06), 0 2px 6px rgb(22 35 58 / 0.06)",
        lift: "0 18px 48px rgb(22 35 58 / 0.18)",
      },
    },
  },
  plugins: [],
};
