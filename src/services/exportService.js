import * as XLSX from 'xlsx';

export const exportLeadsToExcel = (leads) => {
    if (!leads || leads.length === 0) return;

    // Sort leads by ID (ascending: 1, 2, 3...)
    const sortedLeads = [...leads].sort((a, b) => {
        const idA = parseInt(a.id) || 0;
        const idB = parseInt(b.id) || 0;
        return idA - idB; // Ascending order
    });

    const data = sortedLeads.map(lead => ({
        'ID': lead.id,
        'Fecha': lead.fechaIngreso,
        'Nombre': lead.nombre,
        'Empresa': lead.empresa,
        'Teléfono': lead.telefono,
        'Email': lead.email,
        'Propiedad': lead.propiedad,
        'Observaciones': lead.observaciones,
        'Comentarios': lead.comentarios,
        'Estado': lead.estado,
        'Precio': lead.precio,
        'Comisión': lead.comision
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");

    XLSX.writeFile(workbook, "Leads_Export.xlsx");
};

export const exportLeadsToCSV = (leads) => {
    if (!leads || leads.length === 0) return;

    const data = leads.map(lead => ({
        'ID': lead.id,
        'Fecha': lead.fechaIngreso,
        'Nombre': lead.nombre,
        'Empresa': lead.empresa,
        'Teléfono': lead.telefono,
        'Email': lead.email,
        'Propiedad': lead.propiedad,
        'Observaciones': lead.observaciones,
        'Comentarios': lead.comentarios,
        'Estado': lead.estado,
        'Precio': lead.precio,
        'Comisión': lead.comision
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const csvOutput = XLSX.utils.sheet_to_csv(worksheet);

    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "Leads_Export.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};
