/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        pass: "#22c55e",
        fail: "#ef4444",
        inconclusive: "#f59e0b",
      },
    },
  },
  plugins: [],
};
