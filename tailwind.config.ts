import type { Config } from "tailwindcss";

// Every colour is a role, defined once in globals.css.
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: c("page"),
        surface: c("surface"),
        mist: c("mist"),
        line: c("line"),
        sky: { DEFAULT: c("sky"), deep: c("sky-deep") },
        action: { DEFAULT: c("action"), hover: c("action-hover") },
        ink: c("ink"),
        muted: c("muted"),
        ember: c("ember"),
        night: c("night"),
        good: c("good"),
        bad: c("bad"),
      },
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        quran: ["var(--font-quran)", "serif"],
      },
      borderRadius: { card: "20px" },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        pop: { from: { opacity: "0", transform: "scale(.8)" }, "60%": { transform: "scale(1.05)" }, to: { opacity: "1", transform: "none" } },
        beat: { from: { opacity: "0", transform: "scale(1.5)" }, to: { opacity: "1", transform: "none" } },
        draw: { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "0" } },
      },
      animation: {
        rise: "rise .35s cubic-bezier(.2,.8,.2,1) both",
        pop: "pop .3s cubic-bezier(.2,.8,.2,1) both",
        beat: "beat .45s cubic-bezier(.2,.8,.2,1) both",
        draw: "draw .9s cubic-bezier(.4,0,.2,1) both",
      },
    },
  },
  plugins: [],
};
export default config;
