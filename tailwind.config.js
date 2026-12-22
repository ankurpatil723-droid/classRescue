/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Open Sans", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--heading)",
        },
        heading: "var(--heading)",
        "body-text": "var(--body-text)",
        "hero-bg": "var(--hero-bg)",
        "page-bg": "var(--page-bg)",
        "card-bg": "var(--card-bg)",
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "#FFFFFF",
        },
        border: "#EDE8D5",
      },
      borderRadius: {
        xl: "10px",
        lg: "6px",
        md: "4px",
        sm: "4px",
      },
    },
  },
  plugins: [],
};
