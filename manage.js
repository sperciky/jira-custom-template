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
// Header buttons
document.getElementById('create-template-btn').addEventListener('click', openCreateModal);
document.getElementById('create-first-btn')?.addEventListener('click', openCreateModal);
document.getElementById('close-tab-btn').addEventListener('click', () => window.close());

// Modal buttons
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-cancel').addEventListener('click', closeModal);
document.getElementById('modal-save').addEventListener('click', (e) => {
    e.preventDefault();
    saveTemplate();
});

// Import/Export buttons
document.getElementById('import-btn').addEventListener('click', () => {
    document.getElementById('import-file').click();
});

document.getElementById('import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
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
            console.error('Import error:', error);
        }
    };
    reader.readAsText(file);
    
    // Reset file input
    e.target.value = '';
});

document.getElementById('export-btn').addEventListener('click', exportTemplates);

// Filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Update active state
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        // Re-render templates with new filter
        renderTemplates();
    });
});

// Initialize
loadTemplates();
renderTemplates();
});