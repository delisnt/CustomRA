/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Fondo blu-grafite: la GUI sta accanto ai toast, non deve competere.
        ink: {
          950: "#0b1014",
          900: "#10161b",
          850: "#131b21",
          800: "#172028",
          700: "#1e2932",
          600: "#2a3742",
          500: "#3a4a57",
        },
        fg: {
          DEFAULT: "#e6edf3",
          muted: "#93a4b3",
          faint: "#7b8c9a",
        },
        // Blu PlayStation: azione e selezione.
        ps: {
          DEFAULT: "#3f9be0",
          bright: "#66b6f2",
        },
        // Verde Xbox: solo stato "in ascolto".
        live: "#8fc74a",
        warn: "#e3a64a",
        danger: "#e06060",
      },
      fontFamily: {
        display: [
          "Bahnschrift",
          '"Segoe UI Variable Display"',
          '"Segoe UI"',
          "sans-serif",
        ],
        sans: [
          '"Segoe UI Variable Text"',
          '"Segoe UI"',
          "system-ui",
          "sans-serif",
        ],
        mono: ['"Cascadia Mono"', "Consolas", '"Courier New"', "monospace"],
      },
      boxShadow: {
        hud: "0 24px 60px -40px rgba(0, 0, 0, 0.95)",
      },
      keyframes: {
        "status-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
      },
      animation: {
        "status-pulse": "status-pulse 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
