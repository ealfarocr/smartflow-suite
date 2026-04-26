import ColorThief from 'colorthief';

export const extractBrandColors = (imageSrc) => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.src = imageSrc;

        img.onload = () => {
            try {
                const colorThief = new ColorThief();
                const palette = colorThief.getPalette(img, 3); // Get top 3 dominant colors

                if (!palette || palette.length < 3) {
                    resolve(null); // Not enough colors found
                    return;
                }

                // Helper to rgb string
                const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => {
                    const hex = x.toString(16);
                    return hex.length === 1 ? '0' + hex : hex;
                }).join('');

                const colors = {
                    deep: rgbToHex(...palette[0]), // Most dominant -> Background
                    soft: rgbToHex(...palette[1]), // Second -> Panels
                    gold: rgbToHex(...palette[2]), // Third -> Accents
                    light: '#FFFFFF' // Default Light
                };

                resolve(colors);
            } catch (error) {
                console.error("Color extraction failed:", error);
                resolve(null);
            }
        };

        img.onerror = (err) => {
            console.error("Image load failed for extraction:", err);
            reject(err);
        };
    });
};
