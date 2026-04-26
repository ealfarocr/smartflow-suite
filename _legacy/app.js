// Configuration
const API_URL = "YOUR_SCRIPT_URL_HERE"; // User must replace this

// State
let leads = [];
let draggedLeadId = null;

// DOM Elements
const modal = document.getElementById('leadModal');
const newLeadBtn = document.getElementById('newLeadBtn');
const closeModal = document.querySelector('.close-modal');
const leadForm = document.getElementById('leadForm');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    init();
    setupEventListeners();
});

async function init() {
    if (API_URL === "YOUR_SCRIPT_URL_HERE") {
        alert("Por favor, configura la URL de tu Google Apps Script en app.js");
        return;
    }
    await fetchLeads();
}

function setupEventListeners() {
    // Modal
    newLeadBtn.addEventListener('click', () => modal.style.display = 'flex');
    closeModal.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
    });

    // Form
    leadForm.addEventListener('submit', handleFormSubmit);

    // Filters
    searchInput.addEventListener('input', renderBoard);
    sortSelect.addEventListener('change', renderBoard);

    // Drag & Drop Zones
    const columns = document.querySelectorAll('.kanban-column');
    columns.forEach(col => {
        col.addEventListener('dragover', handleDragOver);
        col.addEventListener('drop', handleDrop);
        col.addEventListener('dragenter', (e) => e.preventDefault());
    });
}

// API Calls
async function fetchLeads() {
    try {
        const response = await fetch(`${API_URL}?action=getLeads`);
        const data = await response.json();
        leads = data;
        updateKPIs();
        renderBoard();
    } catch (error) {
        console.error("Error fetching leads:", error);
        alert("Error al cargar leads. Revisa la consola.");
    }
}

async function createLead(leadData) {
    try {
        // Optimistic update
        const tempId = Date.now(); // Temporary ID
        const newLead = {
            ID: tempId,
            INGRESO: new Date().toISOString(),
            ESTADO: "FRIO",
            ...leadData
        };
        leads.push(newLead);
        renderBoard();
        updateKPIs();
        modal.style.display = 'none';
        leadForm.reset();

        // API Call
        const params = new URLSearchParams({ action: 'createLead', ...leadData });
        const response = await fetch(`${API_URL}?${params.toString()}`);
        const result = await response.json();
        
        if (result.success) {
            // Update with real ID
            const index = leads.findIndex(l => l.ID === tempId);
            if (index !== -1) {
                leads[index].ID = result.id;
            }
        }
    } catch (error) {
        console.error("Error creating lead:", error);
        alert("Error al guardar lead.");
    }
}

async function updateLeadStatus(id, newStatus) {
    // Optimistic update
    const lead = leads.find(l => l.ID == id);
    if (!lead) return;
    
    const oldStatus = lead.ESTADO;
    lead.ESTADO = newStatus;
    renderBoard();
    updateKPIs();

    try {
        const params = new URLSearchParams({ 
            action: 'updateLead', 
            ID: id, 
            ESTADO: newStatus 
        });
        await fetch(`${API_URL}?${params.toString()}`);
    } catch (error) {
        console.error("Error updating lead:", error);
        // Revert on error
        lead.ESTADO = oldStatus;
        renderBoard();
        updateKPIs();
        alert("Error al actualizar estado.");
    }
}

// Rendering
function renderBoard() {
    const searchTerm = searchInput.value.toLowerCase();
    const sortValue = sortSelect.value;

    // Filter
    let filteredLeads = leads.filter(lead => {
        const name = (lead.NOMBRE || "").toLowerCase();
        const prop = (lead.PROPIEDAD || "").toLowerCase();
        return name.includes(searchTerm) || prop.includes(searchTerm);
    });

    // Sort
    filteredLeads.sort((a, b) => {
        const dateA = new Date(a.INGRESO);
        const dateB = new Date(b.INGRESO);
        return sortValue === 'newest' ? dateB - dateA : dateA - dateB;
    });

    // Clear columns
    ['FRIO', 'TIBIO', 'CALIENTE', 'VENTA'].forEach(status => {
        const col = document.getElementById(`col-${status.toLowerCase()}`);
        const countBadge = document.getElementById(`count-${status.toLowerCase()}`);
        col.innerHTML = '';
        
        const statusLeads = filteredLeads.filter(l => l.ESTADO === status);
        countBadge.textContent = statusLeads.length;

        statusLeads.forEach(lead => {
            col.appendChild(createCard(lead));
        });
    });
}

function createCard(lead) {
    const card = document.createElement('div');
    card.className = 'lead-card';
    card.draggable = true;
    card.dataset.id = lead.ID;
    card.dataset.status = lead.ESTADO;

    // WhatsApp Link
    const phone = (lead.TELEFONO || "").replace(/\D/g, ''); // Remove non-digits
    const waLink = `https://wa.me/${phone}?text=Hola ${lead.NOMBRE}, te contacto de Signature Real Estate respecto a ${lead.PROPIEDAD}...`;

    // Format Price
    const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(lead.PRECIO || 0);
    const date = new Date(lead.INGRESO).toLocaleDateString();

    card.innerHTML = `
        <div class="card-header">
            <span class="lead-name">${lead.NOMBRE}</span>
            <span class="lead-price">${price}</span>
        </div>
        <div class="card-body">
            <p><i class="fa-solid fa-building"></i> ${lead.PROPIEDAD}</p>
            <p><i class="fa-solid fa-phone"></i> ${lead.TELEFONO}</p>
            ${lead.EMPRESA ? `<p><i class="fa-solid fa-briefcase"></i> ${lead.EMPRESA}</p>` : ''}
        </div>
        <div class="card-footer">
            <span class="lead-date">${date}</span>
            <a href="${waLink}" target="_blank" class="whatsapp-btn" title="Enviar WhatsApp">
                <i class="fa-brands fa-whatsapp"></i>
            </a>
        </div>
    `;

    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);

    return card;
}

// Drag & Drop Logic
function handleDragStart(e) {
    draggedLeadId = this.dataset.id;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    draggedLeadId = null;
    
    // Remove drag-over styles from all columns
    document.querySelectorAll('.kanban-column').forEach(col => {
        col.style.background = '';
    });
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.style.background = 'rgba(255, 255, 255, 0.05)'; // Visual feedback
}

function handleDrop(e) {
    e.preventDefault();
    this.style.background = ''; // Reset background
    
    const newStatus = this.dataset.status;
    if (draggedLeadId && newStatus) {
        // Check if status actually changed
        const lead = leads.find(l => l.ID == draggedLeadId);
        if (lead && lead.ESTADO !== newStatus) {
            updateLeadStatus(draggedLeadId, newStatus);
        }
    }
}

// Form Handling
function handleFormSubmit(e) {
    e.preventDefault();
    const formData = new FormData(leadForm);
    const data = Object.fromEntries(formData.entries());
    createLead(data);
}

// KPIs
function updateKPIs() {
    const total = leads.length;
    const seguimiento = leads.filter(l => l.ESTADO === 'FRIO').length;
    const interesados = leads.filter(l => l.ESTADO === 'TIBIO').length;
    const agendados = leads.filter(l => l.ESTADO === 'CALIENTE').length;
    const ventas = leads.filter(l => l.ESTADO === 'VENTA');
    
    const totalVentas = ventas.length;
    const totalComision = ventas.reduce((sum, l) => sum + (parseFloat(l.COMISION) || 0), 0);

    // Animate numbers (simple implementation)
    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-seguimiento').textContent = seguimiento;
    document.getElementById('kpi-interesados').textContent = interesados;
    document.getElementById('kpi-agendados').textContent = agendados;
    document.getElementById('kpi-ventas').textContent = totalVentas;
    document.getElementById('kpi-comision').textContent = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(totalComision);
}
