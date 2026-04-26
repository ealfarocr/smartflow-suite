import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

/**
 * Generates a high-quality PDF from a React component/DOM element
 * @param {string} elementId - The ID of the DOM element to capture
 * @param {string} fileName - The desired filename for the download
 */
export const generatePDF = async (elementId, fileName = 'Ficha-Propiedad.pdf') => {
    const element = document.getElementById(elementId);
    if (!element) {
        console.error(`Element with id ${elementId} not found`);
        return;
    }

    try {
        // High quality options for html2canvas
        const canvas = await html2canvas(element, {
            scale: 2, // 2x scale for better resolution on Retina/HiDPI
            useCORS: true, // Allow loading remote images (important for property photos)
            logging: false,
            backgroundColor: '#ffffff',
            imageTimeout: 15000, // Wait longer for images
            onclone: (clonedDoc) => {
                // Optional: Modifications to the cloned DOM before capture
                // e.g. hiding buttons, fixing margins
                // const clonedElement = clonedDoc.getElementById(elementId);
                // if (clonedElement) clonedElement.style.margin = '0';
            }
        });

        const imgData = canvas.toDataURL('image/jpeg', 1.0);

        // A4 Paper Size
        // 210mm x 297mm
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        // Calculate dimensions to fit width
        const imgWidth = pdfWidth;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
        pdf.save(fileName);

        return true;
    } catch (error) {
        console.error('Error generating PDF:', error);
        throw error;
    }
};
