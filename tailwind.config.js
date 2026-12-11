/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // I colori arrivano da variabili CSS così gli schemi RA (scuro, nero,
      // chiaro) cambiano senza ricompilare le classi.
      colors: {
        ink: {
          950: "rgb(var(--ink-950) / <alpha-value>)",
          900: "rgb(var(--ink-900) / <alpha-value>)",
          850: "rgb(var(--ink-850) / <alpha-value>)",
          800: "rgb(var(--ink-800) / <alpha-value>)",
          700: "rgb(var(--ink-700) / <alpha-value>)",
          600: "rgb(var(--ink-600) / <alpha-value>)",
          500: "rgb(var(--ink-500) / <alpha-value>)",
        },
        fg: {
          DEFAULT: "rgb(var(--fg) / <alpha-value>)",
          muted: "rgb(var(--fg-muted) / <alpha-value>)",
          faint: "rgb(var(--fg-faint) / <alpha-value>)",
        },
        // Titoli: blu nello scuro, grigio scuro nel chiaro (come RA).
        accent: "rgb(var(--accent) / <alpha-value>)",
        // Blu di stato, focus, barre e link di successo.
        bar: "rgb(var(--bar) / <alpha-value>)",
        gold: "rgb(var(--gold) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
      },
      fontFamily: {
        display: ["Verdana", "Arial", "sans-serif"],
        sans: ["Verdana", "Arial", "sans-serif"],
        mono: ['"Cascadia Mono"', "Consolas", '"Courier New"', "monospace"],
      },
      boxShadow: {
        hud: "0 1px 3px rgba(0, 0, 0, 0.35)",
      },
    },
  },
  plugins: [],
};
