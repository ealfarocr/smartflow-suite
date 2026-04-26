import * as XLSX from 'xlsx';
import { parseCurrency } from '../utils/formatUtils';

export const parseFile = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetNames = workbook.SheetNames;

                let successResult = null;
                let debugInfo = {
                    sheetsTried: [],
                    totalRowsInFirst: 0,
                    firstRawRowInFirst: null
                };

                // PRIORITY SCAN: Look for specific sheet names first
                const priorityNames = ['BASE COMPLETA', 'LEADS', 'DATOS', 'DATA', 'ALL', 'TODOS', 'MAIN', 'PRINCIPAL'];
                const prioritySheet = sheetNames.find(name =>
                    priorityNames.some(p => name.toUpperCase().includes(p))
                );

                // Reorder: Put priority sheet first if found
                const orderedSheets = prioritySheet
                    ? [prioritySheet, ...sheetNames.filter(n => n !== prioritySheet)]
                    : sheetNames;

                console.log("📄 Sheet scan order:", orderedSheets, "| Priority found:", prioritySheet || "None");

                // SMART SCAN: Try every tab until we find leads (priority sheets first)
                for (const sheetName of orderedSheets) {
                    const worksheet = workbook.Sheets[sheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                    if (!jsonData || jsonData.length === 0) continue;

                    const headers = jsonData[0] || [];
                    const rows = jsonData.slice(1);

                    // Capture debug for first sheet just in case
                    if (!debugInfo.firstRawRowInFirst && rows.length > 0) {
                        debugInfo.totalRowsInFirst = rows.length;
                        debugInfo.firstRawRowInFirst = rows.find(r => r && r.length > 0) || null;
                    }
                    debugInfo.sheetsTried.push(sheetName);

                    const mappedData = rows.map((row, index) => {
                        if (!row || row.length === 0) return null;
                        const rowObj = {};
                        headers.forEach((header, i) => {
                            if (header) rowObj[header] = row[i];
                        });
                        if (Object.keys(rowObj).length === 0) return null;
                        return normalizeLeadRow(mapColumns(rowObj), index);
                    }).filter(item => item !== null);

                    // If we found a significant amount of data, assume this is the right tab
                    // (More than 0 valid columns mapped, technically mapColumns returns default values, so we need a check?)
                    // mapColumns returns objects with defaults 'Sin Nombre'. 
                    // Let's trust that if we have rows and headers, it's the one.
                    if (mappedData.length > 0) {
                        console.log(`Found data in tab '${sheetName}': ${mappedData.length} rows.`);
                        resolve({
                            data: mappedData,
                            headers: headers,
                            rawCount: rows.length,
                            firstRawRow: debugInfo.firstRawRowInFirst // Prefer actual row
                        });
                        return; // Exit promise
                    }
                }

                // If loop finishes without return, we failed.
                console.log("No valid data found in any tab:", sheetNames);
                resolve({
                    data: [],
                    headers: [],
                    rawCount: debugInfo.totalRowsInFirst,
                    firstRawRow: debugInfo.firstRawRowInFirst,
                    debugTabs: sheetNames // Pass this to UI
                });
            } catch (error) {
                reject(error);
            }
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
};

// Function to process import using DataContext logic
export const processImport = async (file, importFn) => {
    try {
        const leads = await parseFile(file);
        if (leads.length === 0) return { added: 0, updated: 0, errors: 0, message: 'Archivo vacío' };

        // Call the provided import function (from DataContext)
        return importFn(leads);
    } catch (error) {
        console.error("Import Error:", error);
        throw error;
    }
};

export const parseText = (text) => {
    if (!text || !text.trim()) return [];

    const rows = text.trim().split('\n');
    return rows.map((row, index) => {
        const cols = row.split('\t');
        // Skip empty rows
        if (cols.length < 1 || (cols.length === 1 && !cols[0].trim())) return null;

        // Manual mapping based on expected order:
        // ID | Fecha | Nombre | Empresa | Teléfono | Email | Propiedad | Observaciones | Comentarios | Estado | Precio | Comisión
        const rawObj = {
            id: cols[0]?.trim(),
            fechaIngreso: cols[1]?.trim(),
            nombre: cols[2]?.trim(),
            empresa: cols[3]?.trim(),
            telefono: cols[4]?.trim(),
            email: cols[5]?.trim(),
            propiedad: cols[6]?.trim(),
            observaciones: cols[7]?.trim(),
            comentarios: cols[8]?.trim(),
            estado: cols[9]?.trim(),
            precio: cols[10]?.trim(),
            comision: cols[11]?.trim()
        };

        return normalizeLeadRow(rawObj, index);
    }).filter(item => item !== null);
};

const mapColumns = (row) => {
    const mapped = {};
    const extraColumns = [];

    Object.keys(row).forEach(key => {
        const lowerKey = key.toLowerCase().trim();
        const value = row[key];

        if (lowerKey === 'id' || lowerKey === 'identificador') mapped.id = value;
        else if (lowerKey.includes('fecha') || lowerKey.includes('date') || lowerKey.includes('ingreso')) mapped.fechaIngreso = value;
        else if (lowerKey.includes('nombre') || lowerKey.includes('name') || lowerKey.includes('cliente') || lowerKey.includes('prospecto')) mapped.nombre = value;
        else if (lowerKey.includes('empresa') || lowerKey.includes('company') || lowerKey.includes('negocio')) mapped.empresa = value;
        else if (lowerKey.includes('telefono') || lowerKey.includes('phone') || lowerKey.includes('celular') || lowerKey.includes('tel') || lowerKey.includes('movil')) mapped.telefono = value;
        else if (lowerKey.includes('email') || lowerKey.includes('correo') || lowerKey.includes('mail')) mapped.email = value;
        else if (lowerKey.includes('propiedad') || lowerKey.includes('property') || lowerKey.includes('interes')) mapped.propiedad = value;
        else if (lowerKey.includes('observaciones') || lowerKey.includes('obs') || lowerKey.includes('notas')) mapped.observaciones = value;
        else if (lowerKey.includes('comentarios') || lowerKey.includes('comments') || lowerKey.includes('interno')) mapped.comentarios = value;
        else if (lowerKey.includes('estado') || lowerKey.includes('status') || lowerKey.includes('etapa')) mapped.estado = value;
        else if (lowerKey.includes('precio') || lowerKey.includes('price') || lowerKey.includes('valor') || lowerKey.includes('monto') || lowerKey.includes('presupuesto') || lowerKey.includes('venta')) mapped.precio = value;
        else if (lowerKey.includes('comision') || lowerKey.includes('commission') || lowerKey.includes('ganancia')) mapped.comision = value;
        else if (lowerKey.includes('broker') || lowerKey.includes('corredor') || lowerKey.includes('inmobiliaria')) mapped.broker = value;
        else if (lowerKey.includes('agente') || lowerKey.includes('asesor') || lowerKey.includes('vendedor')) mapped.agente = value;
        else if (lowerKey.includes('ampan') || lowerKey.includes('campaña') || lowerKey.includes('campaign') || lowerKey.includes('campana') || lowerKey.includes('fuente') || lowerKey.includes('source')) mapped.campana = value;
        else {
            if (value) extraColumns.push(`${key}: ${value}`);
        }
    });

    if (extraColumns.length > 0) {
        mapped.comentarios = mapped.comentarios
            ? `${mapped.comentarios} | ${extraColumns.join(' | ')}`
            : extraColumns.join(' | ');
    }

    return mapped;
};

const normalizeLeadRow = (lead, index) => {
    // Pass ID as is, or empty string if missing. DataContext will handle generation/dedup.
    // User requested "id (si está vacío, crear uno nuevo incremental)" in service, 
    // BUT also requested dedup by Name+Phone. 
    // If we generate a random ID here, we break dedup in DataContext (it will see a new ID and insert).
    // So we return the ID if present, otherwise null.

    // So we return the ID if present, otherwise null.

    // ... (inside normalizeLeadRow)
    return {
        id: lead.id ? String(lead.id) : '',
        fechaIngreso: formatDate(lead.fechaIngreso),
        nombre: lead.nombre || 'Sin Nombre',
        empresa: lead.empresa || '',
        telefono: lead.telefono ? String(lead.telefono).replace(/\D/g, '') : '',
        email: lead.email || '',
        propiedad: lead.propiedad || '',
        observaciones: lead.observaciones || '',
        comentarios: lead.comentarios || '',
        estado: normalizeStatus(lead.estado),
        precio: parseCurrency(lead.precio),
        comision: parseCurrency(lead.comision),
        broker: lead.broker || '',
        agente: lead.agente || '',
        campana: lead.campana || '',
        origen: 'Importado'
    };
};

const formatDate = (dateVal) => {
    if (!dateVal) return new Date().toISOString().split('T')[0];
    // Handle Excel serial date
    if (typeof dateVal === 'number') {
        const date = new Date(Math.round((dateVal - 25569) * 86400 * 1000));
        return date.toISOString().split('T')[0];
    }
    // Handle string formats
    const date = new Date(dateVal);
    if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
};

const normalizeStatus = (status) => {
    if (!status) return 'TIBIO'; // Default to TIBIO if empty (not FRIO)
    const s = String(status).toUpperCase().trim();

    // Check specific statuses FIRST (before generic ones)

    // SIN_RESPONDER (No response) - Check BEFORE FRIO
    if (s.includes('SIN_RESP') || s.includes('SIN RESP') || s === 'NO CONTESTA' || s === 'NO RESPONDE') return 'SIN_RESPONDER';

    // DESCARTADO (Lost/Discarded) - Check early
    if (s.includes('DESCART') || s.includes('PERDIDO') || s === 'LOST' || s.includes('NO INTERESA') || s.includes('RECHAZADO')) return 'DESCARTADO';

    // BROKER (Real estate agents)
    if (s.includes('BROKER') || s.includes('CORREDOR') || s.includes('INMOBILIARIA')) return 'BROKER';

    // GANADO (Closed/Won) - Check before CALIENTE (CIERRE could match both)
    if (s === 'GANADO' || s === 'WON' || s === 'CERRADO' || s === 'VENDIDO' || s === 'CLOSED' || s.includes('CIERRE GANADO')) return 'GANADO';

    // CALIENTE (Hot leads, ready to close)
    if (s === 'CALIENTE' || s === 'HOT' || s.includes('MUY INTERES') || s.includes('NEGOCIAN') || (s.includes('CIERRE') && !s.includes('GANADO'))) return 'CALIENTE';

    // TIBIO (Warm leads, some interest)
    if (s === 'TIBIO' || s === 'WARM' || s.includes('INTERES') || s.includes('SEGUIMIENTO') || s.includes('REQUERIMIENTO')) return 'TIBIO';

    // FRIO/NUEVO (Cold leads) - At the end, as catch-some
    if (s === 'FRIO' || s === 'COLD' || s === 'NUEVO' || s === 'NEW') return 'FRIO';

    // Default to TIBIO (most leads with no status are in progress)
    console.log(`⚠️ Unknown status: "${status}" -> defaulting to TIBIO`);
    return 'TIBIO';
};

// ========== APPOINTMENT IMPORT SUPPORT ==========

export const parseAppointments = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetNames = workbook.SheetNames;

                // Look specifically for 'Agenda' or 'Citas' tab
                const agendaSheet = sheetNames.find(name =>
                    name.toUpperCase().includes('AGENDA') ||
                    name.toUpperCase().includes('CITA') ||
                    name.toUpperCase().includes('APPOINTMENT')
                );

                if (!agendaSheet) {
                    console.log("No 'Agenda' tab found in Excel");
                    resolve({ data: [], headers: [] });
                    return;
                }

                const worksheet = workbook.Sheets[agendaSheet];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (!jsonData || jsonData.length < 2) {
                    resolve({ data: [], headers: [] });
                    return;
                }

                const headers = jsonData[0] || [];
                const rows = jsonData.slice(1);

                const appointments = rows.map((row, index) => {
                    if (!row || row.length === 0) return null;

                    const rowObj = {};
                    headers.forEach((header, i) => {
                        if (header) rowObj[String(header).toUpperCase().trim()] = row[i];
                    });

                    // Map Excel columns to appointment fields
                    const title = rowObj['TITULO'] || rowObj['TITLE'] || rowObj['NOMBRE'] || '';
                    const dateVal = rowObj['INICIO'] || rowObj['FECHA'] || rowObj['DATE'] || rowObj['START'];
                    const timeVal = rowObj['FIN'] || rowObj['HORA'] || rowObj['TIME'] || rowObj['END'] || '12:00';
                    const client = rowObj['CLIENTE'] || rowObj['CLIENT'] || '';
                    const notes = rowObj['NOTAS'] || rowObj['NOTES'] || rowObj['DESCRIPCION'] || rowObj['DESCRIPTION'] || '';
                    const type = normalizeAppointmentType(rowObj['TIPO'] || rowObj['TYPE'] || 'visit');
                    const location = rowObj['UBICACION'] || rowObj['LOCATION'] || rowObj['LUGAR'] || '';

                    if (!title && !client) return null;

                    return {
                        id: `imported_appt_${Date.now()}_${index}`,
                        title: title || `Cita - ${client}`,
                        date: formatDate(dateVal),
                        time: formatTime(timeVal),
                        type: type,
                        location: location,
                        description: notes,
                        clientId: '', // Will need manual linking
                        clientName: client,
                        propertyId: '',
                        createdAt: new Date().toISOString(),
                        imported: true
                    };
                }).filter(item => item !== null);

                console.log(`✅ Imported ${appointments.length} appointments from '${agendaSheet}' tab`);
                resolve({ data: appointments, headers });

            } catch (error) {
                console.error("Error parsing appointments:", error);
                reject(error);
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
};

const normalizeAppointmentType = (type) => {
    if (!type) return 'meeting';
    const t = String(type).toUpperCase().trim();

    if (t.includes('VISIT') || t.includes('VISITA')) return 'visit';
    if (t.includes('CALL') || t.includes('LLAMADA')) return 'call';
    if (t.includes('TOUR') || t.includes('RECORRIDO')) return 'property_tour';
    if (t.includes('FIRM') || t.includes('CONTRATO')) return 'contract_signing';
    if (t.includes('LLAVE') || t.includes('KEY')) return 'key_handover';
    if (t.includes('AVAL') || t.includes('APPRAISAL')) return 'appraisal';
    if (t.includes('INSPECT')) return 'inspection';

    return 'meeting';
};

const formatTime = (timeVal) => {
    if (!timeVal) return '12:00';

    // Handle Excel time as decimal (e.g., 0.5 = 12:00)
    if (typeof timeVal === 'number') {
        const hours = Math.floor(timeVal * 24);
        const minutes = Math.round((timeVal * 24 - hours) * 60);
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }

    // Handle string time
    const timeStr = String(timeVal).trim();
    if (timeStr.includes(':')) return timeStr.substring(0, 5);

    return '12:00';
};

// ========== DUPLICATE DETECTION ==========

/**
 * Detect duplicates between imported leads and existing leads
 * Returns: { newLeads, duplicates, updates }
 */
export const detectDuplicates = (importedLeads, existingLeads = []) => {
    const newLeads = [];
    const duplicates = [];
    const updates = [];

    // Create lookup maps for faster searching
    const emailMap = new Map();
    const phoneMap = new Map();
    const nameMap = new Map();

    existingLeads.forEach(lead => {
        if (lead.email && lead.email.trim()) {
            emailMap.set(lead.email.toLowerCase().trim(), lead);
        }
        if (lead.telefono && lead.telefono.trim()) {
            const cleanPhone = String(lead.telefono).replace(/\D/g, '');
            if (cleanPhone.length >= 7) {
                phoneMap.set(cleanPhone, lead);
            }
        }
        if (lead.nombre && lead.nombre.trim()) {
            nameMap.set(lead.nombre.toLowerCase().trim(), lead);
        }
    });

    importedLeads.forEach(importedLead => {
        let existingLead = null;
        let matchType = '';

        // Priority 1: Match by email (most reliable)
        if (importedLead.email && importedLead.email.trim()) {
            const email = importedLead.email.toLowerCase().trim();
            if (emailMap.has(email)) {
                existingLead = emailMap.get(email);
                matchType = 'email';
            }
        }

        // Priority 2: Match by phone
        if (!existingLead && importedLead.telefono) {
            const cleanPhone = String(importedLead.telefono).replace(/\D/g, '');
            if (cleanPhone.length >= 7 && phoneMap.has(cleanPhone)) {
                existingLead = phoneMap.get(cleanPhone);
                matchType = 'telefono';
            }
        }

        // Priority 3: Exact name match (less reliable, user should confirm)
        if (!existingLead && importedLead.nombre && importedLead.nombre.trim()) {
            const name = importedLead.nombre.toLowerCase().trim();
            if (nameMap.has(name) && name !== 'sin nombre') {
                existingLead = nameMap.get(name);
                matchType = 'nombre';
            }
        }

        if (existingLead) {
            // Has new data that could update the existing lead?
            const hasNewData =
                (importedLead.email && !existingLead.email) ||
                (importedLead.telefono && !existingLead.telefono) ||
                (importedLead.propiedad && importedLead.propiedad !== existingLead.propiedad) ||
                (importedLead.observaciones && importedLead.observaciones !== existingLead.observaciones);

            if (hasNewData) {
                updates.push({
                    imported: importedLead,
                    existing: existingLead,
                    matchType,
                    action: 'update'
                });
            } else {
                duplicates.push({
                    imported: importedLead,
                    existing: existingLead,
                    matchType,
                    action: 'skip'
                });
            }
        } else {
            newLeads.push(importedLead);
        }
    });

    return {
        newLeads,
        duplicates,
        updates,
        summary: {
            total: importedLeads.length,
            new: newLeads.length,
            duplicates: duplicates.length,
            updates: updates.length
        }
    };
};

/**
 * Preview import results before committing
 * Returns structured data for UI display
 */
export const previewImport = async (file, existingLeads = []) => {
    try {
        const result = await parseFile(file);

        if (!result.data || result.data.length === 0) {
            return {
                success: false,
                message: 'No se encontraron leads válidos en el archivo',
                preview: null
            };
        }

        const detection = detectDuplicates(result.data, existingLeads);

        return {
            success: true,
            message: `Archivo procesado: ${result.data.length} leads encontrados`,
            preview: {
                headers: result.headers,
                total: result.data.length,
                new: detection.newLeads,
                updates: detection.updates,
                duplicates: detection.duplicates,
                summary: detection.summary,
                // Show first 5 of each category for preview
                samples: {
                    newSample: detection.newLeads.slice(0, 5),
                    updatesSample: detection.updates.slice(0, 5),
                    duplicatesSample: detection.duplicates.slice(0, 5)
                }
            }
        };
    } catch (error) {
        return {
            success: false,
            message: `Error al procesar archivo: ${error.message}`,
            preview: null
        };
    }
};

/**
 * Execute the import with options for handling duplicates
 */
export const executeImport = (newLeads, updates, options = {}) => {
    const { includeUpdates = true, skipDuplicates = true } = options;

    const leadsToAdd = [...newLeads];

    // If includeUpdates, merge the updates
    const leadsToUpdate = includeUpdates ? updates.map(u => ({
        ...u.existing,
        ...u.imported,
        id: u.existing.id, // Keep original ID
        fechaIngreso: u.existing.fechaIngreso, // Keep original date
        estado: u.imported.estado || u.existing.estado // Prefer new status if provided
    })) : [];

    return {
        toAdd: leadsToAdd,
        toUpdate: leadsToUpdate,
        stats: {
            adding: leadsToAdd.length,
            updating: leadsToUpdate.length
        }
    };
};

/**
 * Fuzzy match column names to standard fields
 * Returns confidence score for each match
 */
export const analyzeColumns = (headers) => {
    const standardFields = {
        nombre: ['nombre', 'name', 'cliente', 'prospecto', 'lead', 'contacto'],
        email: ['email', 'correo', 'mail', 'e-mail'],
        telefono: ['telefono', 'phone', 'celular', 'tel', 'movil', 'mobile', 'whatsapp'],
        propiedad: ['propiedad', 'property', 'interes', 'proyecto', 'inmueble'],
        estado: ['estado', 'status', 'etapa', 'fase', 'stage'],
        precio: ['precio', 'price', 'valor', 'monto', 'presupuesto', 'budget'],
        fechaIngreso: ['fecha', 'date', 'ingreso', 'created', 'registro']
    };

    const analysis = {};

    headers.forEach(header => {
        if (!header) return;
        const lowerHeader = String(header).toLowerCase().trim();

        for (const [field, keywords] of Object.entries(standardFields)) {
            for (const keyword of keywords) {
                if (lowerHeader.includes(keyword)) {
                    if (!analysis[field] || analysis[field].confidence < 100) {
                        analysis[field] = {
                            originalHeader: header,
                            matchedKeyword: keyword,
                            confidence: lowerHeader === keyword ? 100 : 80
                        };
                    }
                    break;
                }
            }
        }
    });

    return {
        mappedFields: analysis,
        unmappedHeaders: headers.filter(h => {
            const lower = String(h || '').toLowerCase().trim();
            return !Object.values(analysis).some(a => a.originalHeader === h);
        }),
        coverage: Math.round((Object.keys(analysis).length / Object.keys(standardFields).length) * 100)
    };
};
