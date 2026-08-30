import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                // CYRION Brand System
                bg: {
                    DEFAULT: "#0A0E14",
                    panel: "#111827",
                    elevated: "#1E293B",
                },
                border: {
                    DEFAULT: "#1E293B",
                    subtle: "#0F172A",
                },
                risk: {
                    DEFAULT: "#EF4444",
                    light: "#F97316",
                },
                safe: {
                    DEFAULT: "#22C55E",
                    bright: "#39FF88",
                },
                warn: {
                    DEFAULT: "#EAB308",
                },
                forecast: {
                    DEFAULT: "#22D3EE",
                    soft: "#38BDF8",
                },
                text: {
                    primary: "#F1F5F9",
                    secondary: "#94A3B8",
                    muted: "#475569",
                    mono: "#7DD3FC",
                },
            },
            fontFamily: {
                sans: ["Inter", "IBM Plex Sans", "sans-serif"],
                mono: ["JetBrains Mono", "Fira Code", "monospace"],
            },
            backgroundImage: {
                "grid-lines":
                    "linear-gradient(rgba(30, 41, 59, 0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 41, 59, 0.4) 1px, transparent 1px)",
                "scan-lines":
                    "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(34, 211, 238, 0.015) 2px, rgba(34, 211, 238, 0.015) 4px)",
            },
            backgroundSize: {
                grid: "40px 40px",
            },
            animation: {
                "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
                "glow-cyan": "glow-cyan 2s ease-in-out infinite alternate",
                "fill-bar": "fill-bar 1s ease-out forwards",
                "fade-in": "fade-in 0.3s ease-out",
                "slide-up": "slide-up 0.3s ease-out",
            },
            keyframes: {
                "glow-cyan": {
                    from: { boxShadow: "0 0 5px rgba(34, 211, 238, 0.3)" },
                    to: { boxShadow: "0 0 20px rgba(34, 211, 238, 0.7)" },
                },
                "fill-bar": {
                    from: { width: "0%" },
                    to: { width: "var(--bar-width)" },
                },
                "fade-in": {
                    from: { opacity: "0", transform: "translateY(4px)" },
                    to: { opacity: "1", transform: "translateY(0)" },
                },
                "slide-up": {
                    from: { opacity: "0", transform: "translateY(8px)" },
                    to: { opacity: "1", transform: "translateY(0)" },
                },
            },
            boxShadow: {
                "cyan-glow": "0 0 15px rgba(34, 211, 238, 0.4)",
                "red-glow": "0 0 15px rgba(239, 68, 68, 0.4)",
                "green-glow": "0 0 15px rgba(34, 197, 94, 0.4)",
                panel: "0 4px 24px rgba(0, 0, 0, 0.6)",
            },
        },
    },
    plugins: [],
};

export default config;
