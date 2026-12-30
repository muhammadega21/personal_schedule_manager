/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        mist: "#F4F6F5",
        paper: "#FFFFFF",
        "soft-slate": "#EDF1EF",
        ink: "#202825",
        sage: "#68746F",
        quiet: "#DDE4E0",
        juniper: "#3E776B",
        "juniper-deep": "#315F56",
        wash: "#E8F1EE",
        warning: "#986B32",
        "warning-wash": "#FBF6EF",
        danger: "#A94D49",
        "danger-wash": "#FAF1F0"
      },
      fontFamily: {
        sans: ["Geist", "Arial", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      }
    }
  },
  plugins: []
};
