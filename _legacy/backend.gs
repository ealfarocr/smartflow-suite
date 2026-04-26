function doGet(e) {
  var action = e.parameter.action;
  
  if (action == 'getLeads') {
    return getLeads();
  } else if (action == 'createLead') {
    return createLead(e.parameter);
  } else if (action == 'updateLead') {
    return updateLead(e.parameter);
  } else if (action == 'getKPIs') {
    return getKPIs();
  }
  
  return ContentService.createTextOutput(JSON.stringify({error: 'Invalid action'})).setMimeType(ContentService.MimeType.JSON);
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Leads");
  if (!sheet) {
    sheet = ss.insertSheet("Leads");
    // ID | INGRESO | NOMBRE | EMPRESA | TELEFONO | EMAIL | PROPIEDAD | OBSERVACIONES | COMENTARIOS | ESTADO | PRECIO | COMISION
    sheet.appendRow(["ID", "INGRESO", "NOMBRE", "EMPRESA", "TELEFONO", "EMAIL", "PROPIEDAD", "OBSERVACIONES", "COMENTARIOS", "ESTADO", "PRECIO", "COMISION"]);
  }
  return sheet;
}

function getLeads() {
  var sheet = getSheet();
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var rows = data.slice(1);
  
  var leads = rows.map(function(row) {
    var lead = {};
    headers.forEach(function(header, index) {
      lead[header] = row[index];
    });
    return lead;
  });
  
  return ContentService.createTextOutput(JSON.stringify(leads)).setMimeType(ContentService.MimeType.JSON);
}

function createLead(params) {
  var sheet = getSheet();
  var lastRow = sheet.getLastRow();
  var newId = lastRow; // Simple auto-increment based on row count (header is row 1, first data is row 2, ID 1)
  // If lastRow is 1 (only header), newId should be 1.
  
  var ingreso = new Date();
  var estado = "FRIO"; // Default state
  
  // Params expected: NOMBRE, EMPRESA, TELEFONO, EMAIL, PROPIEDAD, OBSERVACIONES, PRECIO, COMISION
  var rowData = [
    newId,
    ingreso,
    params.NOMBRE || "",
    params.EMPRESA || "",
    params.TELEFONO || "",
    params.EMAIL || "",
    params.PROPIEDAD || "",
    params.OBSERVACIONES || "",
    "", // COMENTARIOS initially empty
    estado,
    params.PRECIO || 0,
    params.COMISION || 0
  ];
  
  sheet.appendRow(rowData);
  
  return ContentService.createTextOutput(JSON.stringify({success: true, id: newId})).setMimeType(ContentService.MimeType.JSON);
}

function updateLead(params) {
  var sheet = getSheet();
  var id = params.ID;
  var data = sheet.getDataRange().getValues();
  
  // Find row by ID (Column A is index 0)
  var rowIndex = -1;
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == id) {
      rowIndex = i + 1; // 1-based index for getRange
      break;
    }
  }
  
  if (rowIndex == -1) {
    return ContentService.createTextOutput(JSON.stringify({error: 'Lead not found'})).setMimeType(ContentService.MimeType.JSON);
  }
  
  // Update specific fields if provided
  // ID | INGRESO | NOMBRE | EMPRESA | TELEFONO | EMAIL | PROPIEDAD | OBSERVACIONES | COMENTARIOS | ESTADO | PRECIO | COMISION
  // 1  | 2       | 3      | 4       | 5        | 6     | 7         | 8             | 9           | 10     | 11     | 12
  
  if (params.ESTADO) sheet.getRange(rowIndex, 10).setValue(params.ESTADO);
  if (params.COMENTARIOS) sheet.getRange(rowIndex, 9).setValue(params.COMENTARIOS);
  // Add other updates as needed, but drag & drop mainly updates ESTADO
  
  return ContentService.createTextOutput(JSON.stringify({success: true})).setMimeType(ContentService.MimeType.JSON);
}

function getKPIs() {
  var sheet = getSheet();
  var data = sheet.getDataRange().getValues();
  var rows = data.slice(1);
  
  var kpis = {
    totalLeads: rows.length,
    seguimiento: 0,
    interesados: 0,
    agendados: 0,
    ventas: 0,
    totalPrecio: 0,
    totalComision: 0
  };
  
  rows.forEach(function(row) {
    var estado = row[9]; // Column J
    var precio = parseFloat(row[10]) || 0; // Column K
    var comision = parseFloat(row[11]) || 0; // Column L
    
    if (estado == "FRIO") kpis.seguimiento++;
    else if (estado == "TIBIO") kpis.interesados++;
    else if (estado == "CALIENTE") kpis.agendados++;
    else if (estado == "VENTA") {
      kpis.ventas++;
      kpis.totalPrecio += precio;
      kpis.totalComision += comision;
    }
  });
  
  return ContentService.createTextOutput(JSON.stringify(kpis)).setMimeType(ContentService.MimeType.JSON);
}
