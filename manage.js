// State variables
let templates = [];
let editingTemplate = null;

// Debug helper (scoped to avoid conflicts)
const DEBUG_MANAGER = {
    enabled: true,
    log: function(message, data = null) {
        if (!this.enabled) return;
        if (data) console.log(`[TEMPLATE-MANAGER] ${message}`, data);
        else console.log(`[TEMPLATE-MANAGER] ${message}`);
    },
    error: function(message, error) {
        console.error(`[TEMPLATE-MANAGER ERROR] ${message}`, error);
    }
};

// Load templates from localStorage
function loadTemplates() {
    try {
        const stored = localStorage.getItem('jiraTemplates');
        templates = stored ? JSON.parse(stored) : [];
        DEBUG_MANAGER.log('Templates loaded', templates.length);
    } catch (error) {
        DEBUG_MANAGER.error('Failed to load templates', error);
        templates = [];
    }
}

// Save templates to localStorage
function saveTemplates() {
    try {
        localStorage.setItem('jiraTemplates', JSON.stringify(templates));
        DEBUG_MANAGER.log('Templates saved', templates.length);
    } catch (error) {
        DEBUG_MANAGER.error('Failed to save templates', error);
    }
}

// Render templates in grid
function renderTemplates() {
    const container = document.getElementById('templates-container');
    const emptyState = document.getElementById('empty-state');
    
    const filteredTemplates = filterTemplates();
    
    if (filteredTemplates.length === 0) {
        container.style.display = 'none';
        emptyState.style.display = 'block';
    } else {
        container.style.display = 'grid';
        emptyState.style.display = 'none';
    }
    
    container.innerHTML = filteredTemplates.map(template => `
        <div class="template-card">
            <div class="template-header">
                <div class="template-title">${template.name}</div>
                <span class="template-category">${template.category}</span>
            </div>
            ${template.summary ? `
                <div class="template-summary">
                    <strong>Summary:</strong> ${template.summary}
                </div>
            ` : ''}
            <div class="template-content">${template.content}</div>
            <div class="template-actions">
                <button class="btn btn-apply" onclick="useTemplate('${template.id}')">📋 Use</button>
                <button class="btn btn-edit" onclick="editTemplate('${template.id}')">✏️ Edit</button>
                <button class="btn btn-secondary" onclick="duplicateTemplate('${template.id}')">📑 Copy</button>
                <button class="btn btn-delete" onclick="deleteTemplate('${template.id}')">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
    
    updateStats();
}

// Update statistics
function updateStats() {
    document.getElementById('total-templates').textContent = templates.length;
    
    const categories = new Set(templates.map(t => t.category));
    document.getElementById('total-categories').textContent = categories.size;
    
    const totalUsage = templates.reduce((sum, t) => sum + (t.usageCount || 0), 0);
    document.getElementById('total-usage').textContent = totalUsage;
    
    // Find last modified
    if (templates.length > 0) {
        const dates = templates.map(t => new Date(t.updatedAt || t.createdAt));
        const lastModified = new Date(Math.max(...dates));
        const today = new Date();
        const diffTime = Math.abs(today - lastModified);
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) {
            document.getElementById('last-modified').textContent = 'Today';
        } else if (diffDays === 1) {
            document.getElementById('last-modified').textContent = 'Yesterday';
        } else {
            document.getElementById('last-modified').textContent = `${diffDays}d ago`;
        }
    }
}

// Open create/edit modal
function openCreateModal() {
    DEBUG_MANAGER.log('Opening create modal');
    editingTemplate = null;
    document.getElementById('modal-title').textContent = 'Create Template';
    
    // Reset form
    const form = document.getElementById('template-form');
    if (form) {
        form.reset();
    } else {
        DEBUG_MANAGER.error('Form not found');
    }
    
    // Show modal
    const modal = document.getElementById('template-modal');
    if (modal) {
        modal.classList.add('active');
        DEBUG_MANAGER.log('Modal opened');
    } else {
        DEBUG_MANAGER.error('Modal element not found');
    }
}

// Close modal
function closeModal() {
    document.getElementById('template-modal').classList.remove('active');
    editingTemplate = null;
}

// Save template
function saveTemplate() {
    const name = document.getElementById('template-name').value.trim();
    const category = document.getElementById('template-category').value;
    const summary = document.getElementById('template-summary').value.trim();
    const content = document.getElementById('template-content').value.trim();
    
    if (!name || !content) {
        showMessage('Please fill in all required fields', 'error');
        return;
    }
    
    const template = {
        id: editingTemplate ? editingTemplate.id : Date.now().toString(),
        name: name,
        category: category,
        summary: summary,
        content: content,
        createdAt: editingTemplate ? editingTemplate.createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        usageCount: editingTemplate ? editingTemplate.usageCount : 0
    };
    
    if (editingTemplate) {
        const index = templates.findIndex(t => t.id === template.id);
        templates[index] = template;
    } else {
        templates.push(template);
    }
    
    saveTemplates();
    renderTemplates();
    closeModal();
    showMessage(`Template "${name}" ${editingTemplate ? 'updated' : 'created'} successfully`, 'success');
}

// Delete template
function deleteTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    if (confirm(`Are you sure you want to delete "${template.name}"?`)) {
        templates = templates.filter(t => t.id !== templateId);
        saveTemplates();
        renderTemplates();
        showMessage('Template deleted successfully', 'success');
    }
}

// Duplicate template
function duplicateTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    const newTemplate = {
        ...template,
        id: Date.now().toString(),
        name: `${template.name} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        usageCount: 0
    };
    
    templates.push(newTemplate);
    saveTemplates();
    renderTemplates();
    showMessage(`Template duplicated as "${newTemplate.name}"`, 'success');
}

// Edit template
function editTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    editingTemplate = template;
    document.getElementById('modal-title').textContent = 'Edit Template';
    document.getElementById('template-name').value = template.name;
    document.getElementById('template-category').value = template.category;
    document.getElementById('template-summary').value = template.summary || '';
    document.getElementById('template-content').value = template.content;
    document.getElementById('template-modal').classList.add('active');
}

// View template
function viewTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    // Increment usage count
    template.usageCount++;
    saveTemplates();
    
    // Navigate to preview page with template data
    const params = new URLSearchParams({
        id: template.id,
        mode: 'view'
    });
    window.location.href = `preview.html?${params.toString()}`;
}

// Use template (copy to clipboard as JIRA description)
function useTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    // Increment usage count
    template.usageCount++;
    saveTemplates();
    renderTemplates();
    
    // Copy content to clipboard
    navigator.clipboard.writeText(template.content)
        .then(() => {
            showMessage(`Template content copied to clipboard! Paste it into JIRA.`, 'success');
        })
        .catch(err => {
            showMessage('Failed to copy to clipboard', 'error');
            console.error('Clipboard error:', err);
        });
}

// Show message notification
function showMessage(text, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = text;
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? '#10b981' : '#ef4444'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => messageDiv.remove(), 300);
    }, 3000);
}

// Filter templates
function filterTemplates() {
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    
    // Get active filter button
    const activeFilterBtn = document.querySelector('.filter-btn.active');
    const categoryFilter = activeFilterBtn ? activeFilterBtn.dataset.filter : 'all';
    
    return templates.filter(template => {
        const matchesSearch = !searchTerm || 
            template.name.toLowerCase().includes(searchTerm) ||
            template.content.toLowerCase().includes(searchTerm);
        
        const matchesCategory = categoryFilter === 'all' || template.category === categoryFilter;
        
        return matchesSearch && matchesCategory;
    });
}

// Export templates
function exportTemplates() {
    if (templates.length === 0) {
        showMessage('No templates to export', 'error');
        return;
    }
    
    const dataStr = JSON.stringify(templates, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `jira-templates-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    showMessage('Templates exported successfully', 'success');
}

// Event listeners for modal
document.getElementById('template-modal').addEventListener('click', (e) => {
    if (e.target.id === 'template-modal') {
        closeModal();
    }
});

// Event listeners for search
document.getElementById('search-input').addEventListener('input', renderTemplates);

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Wire up all button event listeners
document.addEventListener('DOMContentLoaded', () => {
    DEBUG_MANAGER.log('DOM Content Loaded - Initializing event listeners');
    
    // Header buttons
    const createBtn = document.getElementById('create-template-btn');
    const createFirstBtn = document.getElementById('create-first-btn');
    const closeBtn = document.getElementById('close-tab-btn');
    
    DEBUG_MANAGER.log('Create button found:', !!createBtn);
    DEBUG_MANAGER.log('Create first button found:', !!createFirstBtn);
    DEBUG_MANAGER.log('Close button found:', !!closeBtn);
    
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            DEBUG_MANAGER.log('Create template button clicked');
            openCreateModal();
        });
    } else {
        DEBUG_MANAGER.error('Create template button not found in DOM');
    }
    
    if (createFirstBtn) {
        createFirstBtn.addEventListener('click', () => {
            DEBUG_MANAGER.log('Create first template button clicked');
            openCreateModal();
        });
    }
    
    if (closeBtn) {
        closeBtn.addEventListener('click', () => window.close());
    }
    
    // Modal buttons
    const modalClose = document.getElementById('modal-close');
    const modalCancel = document.getElementById('modal-cancel');
    const modalSave = document.getElementById('modal-save');
    
    DEBUG_MANAGER.log('Modal close found:', !!modalClose);
    DEBUG_MANAGER.log('Modal cancel found:', !!modalCancel);
    DEBUG_MANAGER.log('Modal save found:', !!modalSave);
    
    if (modalClose) {
        modalClose.addEventListener('click', closeModal);
    }
    
    if (modalCancel) {
        modalCancel.addEventListener('click', closeModal);
    }
    
    if (modalSave) {
        modalSave.addEventListener('click', (e) => {
            e.preventDefault();
            DEBUG_MANAGER.log('Save button clicked');
            saveTemplate();
        });
    }
    
    // Import/Export buttons
    const importBtn = document.getElementById('import-btn');
    const exportBtn = document.getElementById('export-btn');
    
    if (importBtn) {
        importBtn.addEventListener('click', () => {
            DEBUG_MANAGER.log('Import button clicked');
            document.getElementById('import-file').click();
        });
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', exportTemplates);
    }
    
    document.getElementById('import-file').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        DEBUG_MANAGER.log('Importing file:', file.name);
        
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedTemplates = JSON.parse(event.target.result);
                
                if (!Array.isArray(importedTemplates)) {
                    throw new Error('Invalid format');
                }
                
                // Add imported templates with new IDs to avoid conflicts
                importedTemplates.forEach(template => {
                    template.id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
                    template.createdAt = new Date().toISOString();
                    template.updatedAt = new Date().toISOString();
                    templates.push(template);
                });
                
                saveTemplates();
                renderTemplates();
                showMessage(`Imported ${importedTemplates.length} template(s) successfully`, 'success');
            } catch (error) {
                showMessage('Failed to import templates. Invalid file format.', 'error');
                DEBUG_MANAGER.error('Import error', error);
            }
        };
        reader.readAsText(file);
        
        // Reset file input
        e.target.value = '';
    });
    
    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            DEBUG_MANAGER.log('Filter clicked:', e.target.dataset.filter);
            // Update active state
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            // Re-render templates with new filter
            renderTemplates();
        });
    });
    
    // Initialize
    DEBUG_MANAGER.log('Loading templates...');
    loadTemplates();
    renderTemplates();
    DEBUG_MANAGER.log('Initialization complete');
});