
import fs from 'fs';

const API_KEY = 'AIzaSyDpGBRLW9H9SJMheb5l4NMhCwf_Y97FvaY';
const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`;

async function main() {
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status} ${await response.text()}`);
        }
        const json = await response.json();

        if (json.models) {
            const modelNames = json.models
                .filter(m => m.name.includes('gemini'))
                .map(m => `- ${m.name} (Methods: ${m.supportedGenerationMethods.join(', ')})`)
                .join('\n');

            fs.writeFileSync('models_list.txt', "Available Models:\n" + modelNames);
            console.log("Written to models_list.txt");
        } else {
            console.log("No models found:", json);
        }
    } catch (e) {
        console.error("Error:", e);
    }
}

main();
