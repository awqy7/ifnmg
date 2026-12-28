/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/lib/coach.ts",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/contexts/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      spacing: { ...Object.fromEntries([1,2,3,4,5].map(n => [`space-${n}`, `var(--space-${n})`])), margem: "1rem", regular: "2rem", secao: "1.5rem", horario: "4.75rem" },
      colors: {
        "papel": "var(--papel)",
        "folha": "var(--folha)",
        "tinta": "var(--tinta)",
        "grafite": "var(--grafite)",
        "campus": "var(--campus)",
        "sobre-campus": "var(--sobre-campus)",
        "prazo": "var(--prazo)",
        "atraso": "var(--atraso)",
        "registro": "var(--registro)",
        "linha": "var(--linha)",

        concluido: "var(--concluido)",
      },
      fontFamily: {
        sans: "var(--font-sans)",
        display: "var(--font-display)",
        mono: "var(--font-mono)",
      },
      fontSize: Object.fromEntries([1,2,3,4,5,6,7,"display"].map(n => [`scale-${n}`, `var(--scale-${n})`])),
      borderRadius: {
        selo: "999px", campo: "14px", foco: "24px",
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
    },
  },
  plugins: [],
};
