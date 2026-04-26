/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                brand: {
                    deep: 'var(--color-brand-deep)', // Fondo General
                    soft: 'var(--color-brand-soft)', // Sidebar y Cards
                    gold: 'var(--color-brand-gold)', // Textos Clave y Acentos
                    light: 'var(--color-brand-light)', // Texto Secundario / Detalles
                },
                // Mantener colores de estado para funcionalidad
                status: {
                    frio: '#3B82F6',
                    tibio: '#EAB308',
                    caliente: '#EF4444',
                    venta: '#39FF14', // Verde Fosforescente
                }
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
                heading: ['Outfit', 'sans-serif'],
            },
            boxShadow: {
                'neon': '0 0 10px rgba(197, 160, 89, 0.3)',
                'neon-hover': '0 0 20px rgba(197, 160, 89, 0.15)',
                'neon-focus': '0 0 15px rgba(197, 160, 89, 0.2)',
            }
        },
    },
    plugins: [],
}
