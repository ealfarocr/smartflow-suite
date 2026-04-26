import React, { createContext, useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useFirebase } from './FirebaseContext';

const ThemeContext = createContext();

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
    // ... (state matching existing code)
    // FORCE DARK MODE for Glassmorphism UI
    const [theme, setTheme] = useState('dark');
    const [brandColors, setBrandColors] = useState(() => {
        const defaults = {
            deep: '#0F172A',
            soft: '#1E293B',
            gold: '#F59E0B', // Amber/Gold for SFS
            light: '#F8FAFC'
        };
        try {
            const saved = localStorage.getItem('brandColors');
            if (saved) {
                const parsed = JSON.parse(saved);
                // Validate if values are strings
                if (typeof parsed.deep !== 'string' || typeof parsed.soft !== 'string' || typeof parsed.gold !== 'string') {
                    console.warn("Invalid brandColors detected in localStorage. Resetting.");
                    return defaults;
                }
                return parsed;
            }
        } catch (e) {
            console.error("Error parsing brandColors:", e);
        }
        return defaults;
    });

    // NEW: Get saveSetting and fetchSettings from Firebase
    const { saveSetting, fetchSettings } = useFirebase(); // Added fetchSettings

    const location = useLocation();

    // 1. Initial Load & Listen for Company Changes
    useEffect(() => {
        const loadBranding = async () => {
            const companyId = localStorage.getItem('crm_spreadsheet_id');
            const companyName = localStorage.getItem('companyName');

            // NEW: If we are on the login page AND no sid is provided in URL, use default SFS branding
            // This prevents "persistent" client themes from previous sessions
            const params = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search);
            const sid = params.get('sid');
            
            if (location.pathname.includes('login') && !sid) {
                console.log("🎨 ThemeContext: Neutral login detected. Resetting theme.");
                resetTheme();
                return;
            }

            // CASE 1: Master Admin Panel shouldn't inherit client branding
            if (location.pathname.includes('master-admin')) {
                // Determine if we need to reset to default SFS Blue
                // We use a light touch: just ensure we aren't stuck on a green theme
                const savedTheme = localStorage.getItem('sre_brand_colors');
                if (savedTheme) {
                    // If we are in Master Admin but have SRE colors, strictly speaking we should reset.
                    // But let's check if the user is "impersonating" inside Master Admin? No, Master Admin is the control panel.
                    // RESET TO DEFAULTS
                    resetTheme(); // This restores Blue/Gold
                }
                return;
            }

            // CASE 2: No Company ID (Global/Default)
            if (!companyId) {
                // Try to load from local storage fallback
                const localColors = localStorage.getItem('brandColors');
                if (localColors) {
                    setBrandColors(JSON.parse(localColors));
                }
                return;
            }

            // CASE 3: Active Company Context
            try {
                // A. Check Local Cache First (Speed)
                const localColors = localStorage.getItem('brandColors');
                if (localColors) {
                    const parsed = JSON.parse(localColors);
                    setBrandColors(parsed);
                    applyColors(parsed);
                }

                // B. Fetch Latest from Cloud (Reliability)
                console.log("🎨 ThemeContext: Fetching branding for", companyId);
                const settings = await fetchSettings(); // Context knows the ID from localStorage

                if (settings && settings.brandColors) {
                    let colors = settings.brandColors;
                    if (typeof colors === 'string') colors = JSON.parse(colors);

                    // VALIDATE
                    if (colors && typeof colors.deep === 'string' && typeof colors.soft === 'string' && typeof colors.gold === 'string') {
                        // Update State only if valid
                        setBrandColors(colors);
                        applyColors(colors);
                        // Update Cache
                        localStorage.setItem('brandColors', JSON.stringify(colors));
                        // Also set 'sre_brand_colors' for legacy compatibility if it appears to be SRE
                        if (companyName?.toLowerCase().includes('signature')) {
                            localStorage.setItem('sre_brand_colors', JSON.stringify(colors));
                        }
                    } else {
                        console.warn("Skipping invalid brandColors from cloud:", colors);
                    }
                } else if ((companyName && companyName.toLowerCase().includes('signature'))) {
                    // SRE FALLBACK (ThemeContext) - AGGRESSIVE
                    // If cloud has no colors, but Name/ID matches SRE, FORCE Green Theme
                    console.log("🎨 ThemeContext: Applying SRE Fallback (Green/Gold) - Name Match");
                    const sreColors = {
                        deep: '#09292A',
                        soft: '#114445',
                        gold: '#D7BD8A',
                        light: '#F4F4F4'
                    };
                    setBrandColors(sreColors);
                    applyColors(sreColors);
                    localStorage.setItem('sre_brand_colors', JSON.stringify(sreColors));

                    // REMOVED LOGO INJECTION: URL was broken. User must upload manually.
                }

                if (settings && settings.companyLogo) {
                    localStorage.setItem('companyLogo', settings.companyLogo);
                    window.dispatchEvent(new Event('logoUpdated'));
                }

                // Update Browser Tab Title Only - FORCE SFS DEFAULT
                document.title = 'SmartFlow Suite';

                // REMOVED: Dynamic Favicon logic. SFS Favicon must persist.

            } catch (e) {
                console.error("Theme Load Error:", e);
            }
        };

        loadBranding();

        // Listen for internal events
        const handleBrandUpdate = () => {
            const saved = localStorage.getItem('sre_brand_colors') || localStorage.getItem('brandColors');
            if (saved) {
                try {
                    const colors = JSON.parse(saved);
                    setBrandColors(colors);
                    applyColors(colors);
                } catch (e) {
                    console.error('Error parsing brand colors:', e);
                }
            }
        };

        window.addEventListener('companyNameUpdated', loadBranding);
        window.addEventListener('brandColorsUpdated', handleBrandUpdate);
        return () => {
            window.removeEventListener('companyNameUpdated', loadBranding);
            window.removeEventListener('brandColorsUpdated', handleBrandUpdate);
        };

    }, [location.pathname]);

    // Helper to apply variable CSS
    const applyColors = (colors) => {
        const root = document.documentElement;
        Object.entries(colors).forEach(([key, value]) => {
            root.style.setProperty(`--color-brand-${key}`, value);
        });
    };

    // 2. Legacy Theme Effect (Dark/Light Mode)
    useEffect(() => {
        // ... (Keep existing Dark/Light logic if needed, or simplify)
        const root = window.document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem('sre_theme', theme);
    }, [theme]);


    const updateBrandColor = (key, value) => {
        const newColors = { ...brandColors, [key]: value };
        setBrandColors(newColors);
        document.documentElement.style.setProperty(`--color-brand-${key}`, value);

        // Local Save
        localStorage.setItem('brandColors', JSON.stringify(newColors));

        // Cloud Save
        saveSetting('brandColors', JSON.stringify(newColors));
    };

    const resetTheme = () => {
        const defaults = {
            deep: '#0F172A', // Slate 900 (Unified Blue)
            soft: '#1E293B', // Slate 800
            gold: '#F59E0B', // Amber/Gold for SFS
            light: '#F8FAFC'
        };
        setBrandColors(defaults);
        Object.entries(defaults).forEach(([key, value]) => {
            document.documentElement.style.setProperty(`--color-brand-${key}`, value);
        });

        // Clear Local Overrides
        localStorage.removeItem('sre_brand_colors');
        localStorage.removeItem('brandColors');

        // DO NOT SAVE TO CLOUD (SAFETY FIX)
        // saveSetting('brandColors', JSON.stringify(defaults)); 

        // FORCE DARK MODE
        setTheme('dark');
        localStorage.setItem('sre_theme', 'dark');
    };

    const toggleTheme = () => {
        const newTheme = theme === 'dark' ? 'light' : 'dark';
        setTheme(newTheme);
        localStorage.setItem('sre_theme', newTheme);

        // Apply corresponding colors for the theme
        if (newTheme === 'light') {
            // Light mode colors
            const lightColors = {
                deep: '#F9F9F7',
                soft: '#FFFFFF',
                gold: brandColors.gold, // Keep user's accent color
                light: '#0F172A'
            };
            Object.entries(lightColors).forEach(([key, value]) => {
                document.documentElement.style.setProperty(`--color-brand-${key}`, value);
            });
        } else {
            // Dark mode - restore to saved brand colors or defaults
            const darkColors = {
                deep: brandColors.deep || '#0F172A',
                soft: brandColors.soft || '#1E293B',
                gold: brandColors.gold || '#C5A059',
                light: brandColors.light || '#F8FAFC'
            };
            Object.entries(darkColors).forEach(([key, value]) => {
                document.documentElement.style.setProperty(`--color-brand-${key}`, value);
            });
        }
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, brandColors, updateBrandColor, resetTheme }}>
            {children}
        </ThemeContext.Provider>
    );
};
