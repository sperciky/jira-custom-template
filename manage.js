// State variables
let templates = [];
let categories = [];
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

// Load templates from chrome.storage (shared across extension)
function loadTemplates() {
    try {
        chrome.storage.local.get(['jiraTemplates'], (result) => {
            templates = result.jiraTemplates || [];
            DEBUG_MANAGER.log('Templates loaded', templates.length);
            renderTemplates();
        });
    } catch (error) {
        DEBUG_MANAGER.error('Failed to load templates', error);
        templates = [];
    }
}

// Load categories from chrome.storage
function loadCategories() {
    try {
        chrome.storage.local.get(['jiraCategories'], (result) => {
            // Default categories if none exist
            const defaultCategories = ['General', 'Development', 'Testing', 'DevOps', 'Product', 'Support'];
            categories = result.jiraCategories || defaultCategories;
            DEBUG_MANAGER.log('Categories loaded', categories);
            renderCategories();
            renderCategoryFilter();
            updateCategoryDropdown();
        });
    } catch (error) {
        DEBUG_MANAGER.error('Failed to load categories', error);
        categories = ['General'];
    }
}

// Save categories to chrome.storage
function saveCategories() {
    try {
        chrome.storage.local.set({ jiraCategories: categories }, () => {
            DEBUG_MANAGER.log('Categories saved', categories);
        });
    } catch (error) {
        DEBUG_MANAGER.error('Failed to save categories', error);
    }
}

// Save templates to chrome.storage (shared across extension)
function saveTemplates() {
    try {
        chrome.storage.local.set({ jiraTemplates: templates }, () => {
            DEBUG_MANAGER.log('Templates saved', templates.length);
        });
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
        <div class="template-card" data-template-id="${template.id}">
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
                <button class="btn btn-apply template-use-btn" style="background: #00875a !important; color: white !important; font-weight: 500 !important;">📋 Use</button>
                <button class="btn btn-edit template-edit-btn" style="background: #0052cc !important; color: white !important; font-weight: 500 !important;">✏️ Edit</button>
                <button class="btn btn-secondary template-duplicate-btn" style="background: #f4f5f7 !important; color: #172b4d !important; font-weight: 500 !important;">📑 Copy</button>
                <button class="btn btn-delete template-delete-btn" style="background: #de350b !important; color: white !important; font-weight: 500 !important;">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
    
    // Add event listeners to all buttons
    document.querySelectorAll('.template-card').forEach(card => {
        const templateId = card.dataset.templateId;
        
        card.querySelector('.template-use-btn').addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            DEBUG_MANAGER.log('Use button clicked:', templateId);
            window.useTemplate(templateId);
        });
        
        card.querySelector('.template-edit-btn').addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            DEBUG_MANAGER.log('Edit button clicked:', templateId);
            window.editTemplate(templateId);
        });
        
        card.querySelector('.template-duplicate-btn').addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            DEBUG_MANAGER.log('Duplicate button clicked:', templateId);
            window.duplicateTemplate(templateId);
        });
        
        card.querySelector('.template-delete-btn').addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            DEBUG_MANAGER.log('Delete button clicked:', templateId);
            window.deleteTemplate(templateId);
        });
    });
    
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

// Edit template
window.editTemplate = function(templateId) {
    DEBUG_MANAGER.log('Edit button clicked for template:', templateId);
    console.log('Templates array:', templates);
    
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        DEBUG_MANAGER.error('Template not found:', templateId);
        alert('Template not found!');
        return;
    }
    
    DEBUG_MANAGER.log('Editing template:', template.name);
    
    editingTemplate = template;
    
    const modalTitle = document.getElementById('modal-title');
    const templateName = document.getElementById('template-name');
    const templateCategory = document.getElementById('template-category');
    const templateSummary = document.getElementById('template-summary');
    const templateContent = document.getElementById('template-content');
    const modal = document.getElementById('template-modal');
    
    DEBUG_MANAGER.log('Modal elements found:', {
        modalTitle: !!modalTitle,
        templateName: !!templateName,
        templateCategory: !!templateCategory,
        templateSummary: !!templateSummary,
        templateContent: !!templateContent,
        modal: !!modal
    });
    
    if (modalTitle) modalTitle.textContent = 'Edit Template';
    if (templateName) templateName.value = template.name;
    if (templateCategory) templateCategory.value = template.category;
    if (templateSummary) templateSummary.value = template.summary || '';
    if (templateContent) templateContent.value = template.content;
    if (modal) {
        modal.classList.add('active');
        DEBUG_MANAGER.log('Modal opened');
    } else {
        DEBUG_MANAGER.error('Modal not found!');
    }
}

// Delete template
window.deleteTemplate = function(templateId) {
    DEBUG_MANAGER.log('Delete button clicked for template:', templateId);
    
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        DEBUG_MANAGER.error('Template not found:', templateId);
        return;
    }
    
    if (confirm(`Are you sure you want to delete "${template.name}"?`)) {
        templates = templates.filter(t => t.id !== templateId);
        saveTemplates();
        renderTemplates();
        showMessage('Template deleted successfully', 'success');
    }
}

// Duplicate template
window.duplicateTemplate = function(templateId) {
    DEBUG_MANAGER.log('Duplicate button clicked for template:', templateId);
    
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        DEBUG_MANAGER.error('Template not found:', templateId);
        return;
    }
    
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

// Use template (copy to clipboard as JIRA description)
window.useTemplate = function(templateId) {
    DEBUG_MANAGER.log('Use button clicked for template:', templateId);
    
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        DEBUG_MANAGER.error('Template not found:', templateId);
        return;
    }
    
    // Increment usage count
    template.usageCount = (template.usageCount || 0) + 1;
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

// Render categories in the modal
function renderCategories() {
    const container = document.getElementById('categories-list');
    if (!container) return;

    container.innerHTML = categories.map(category => {
        // Don't allow deleting General category
        const isGeneral = category === 'General';
        return `
            <div class="category-item" style="display: flex; align-items: center; padding: 10px; background: #f4f5f7; border-radius: 4px;">
                <input type="text" value="${category}" data-category="${category}"
                       class="category-name-input"
                       style="flex: 1; border: 1px solid transparent; background: transparent; padding: 5px;"
                       ${isGeneral ? 'readonly' : ''}>
                <button class="btn btn-secondary update-category-btn" data-category="${category}"
                        style="margin: 0 5px; padding: 5px 10px; display: none;"
                        ${isGeneral ? 'disabled' : ''}>Save</button>
                <button class="btn btn-delete delete-category-btn" data-category="${category}"
                        style="padding: 5px 10px;"
                        ${isGeneral ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : ''}>
                    ${isGeneral ? '🔒' : '🗑️'}
                </button>
            </div>
        `;
    }).join('');

    // Add event listeners for editing category names
    container.querySelectorAll('.category-name-input').forEach(input => {
        if (!input.readOnly) {
            input.addEventListener('focus', function() {
                this.style.border = '1px solid #0052cc';
                this.style.background = 'white';
                const saveBtn = this.parentElement.querySelector('.update-category-btn');
                if (saveBtn) saveBtn.style.display = 'inline-block';
            });

            input.addEventListener('blur', function() {
                // Delay to allow save button click
                setTimeout(() => {
                    this.style.border = '1px solid transparent';
                    this.style.background = 'transparent';
                    const saveBtn = this.parentElement.querySelector('.update-category-btn');
                    if (saveBtn) saveBtn.style.display = 'none';
                }, 200);
            });
        }
    });

    // Add event listeners for update buttons
    container.querySelectorAll('.update-category-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const oldName = this.dataset.category;
            const input = this.parentElement.querySelector('.category-name-input');
            const newName = input.value.trim();

            if (newName && newName !== oldName) {
                updateCategoryName(oldName, newName);
            }
        });
    });

    // Add event listeners for delete buttons
    container.querySelectorAll('.delete-category-btn').forEach(btn => {
        if (!btn.disabled) {
            btn.addEventListener('click', function() {
                const category = this.dataset.category;
                deleteCategory(category);
            });
        }
    });
}

// Render category filter buttons
function renderCategoryFilter() {
    const container = document.getElementById('filter-buttons-container');
    if (!container) return;

    // Keep the "All" button
    const allButton = container.querySelector('[data-filter="all"]');

    // Clear other buttons
    container.innerHTML = '';

    // Re-add the "All" button
    if (allButton) {
        container.appendChild(allButton);
    } else {
        const newAllBtn = document.createElement('button');
        newAllBtn.className = 'filter-btn active';
        newAllBtn.dataset.filter = 'all';
        newAllBtn.textContent = 'All';
        container.appendChild(newAllBtn);
    }

    // Add category buttons
    categories.forEach(category => {
        const btn = document.createElement('button');
        btn.className = 'filter-btn';
        btn.dataset.filter = category;
        btn.textContent = category;
        container.appendChild(btn);
    });

    // Re-attach event listeners
    container.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            DEBUG_MANAGER.log('Filter clicked:', e.target.dataset.filter);
            // Update active state
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            // Re-render templates with new filter
            renderTemplates();
        });
    });
}

// Update category dropdown in template form
function updateCategoryDropdown() {
    const select = document.getElementById('template-category');
    if (!select) return;

    const currentValue = select.value;
    select.innerHTML = categories.map(category =>
        `<option value="${category}">${category}</option>`
    ).join('');

    // Restore previous selection if it still exists
    if (currentValue && categories.includes(currentValue)) {
        select.value = currentValue;
    }
}

// Add a new category
function addCategory(categoryName) {
    const trimmedName = categoryName.trim();

    if (!trimmedName) {
        showMessage('Please enter a category name', 'error');
        return;
    }

    if (categories.includes(trimmedName)) {
        showMessage('Category already exists', 'error');
        return;
    }

    categories.push(trimmedName);
    saveCategories();
    renderCategories();
    renderCategoryFilter();
    updateCategoryDropdown();
    showMessage(`Category "${trimmedName}" added successfully`, 'success');
}

// Update category name
function updateCategoryName(oldName, newName) {
    const trimmedNew = newName.trim();

    if (!trimmedNew) {
        showMessage('Category name cannot be empty', 'error');
        return;
    }

    if (oldName === trimmedNew) return;

    if (categories.includes(trimmedNew)) {
        showMessage('A category with this name already exists', 'error');
        return;
    }

    // Update category name in array
    const index = categories.indexOf(oldName);
    if (index > -1) {
        categories[index] = trimmedNew;
        saveCategories();

        // Update templates with this category
        let updated = false;
        templates.forEach(template => {
            if (template.category === oldName) {
                template.category = trimmedNew;
                updated = true;
            }
        });

        if (updated) {
            saveTemplates();
            renderTemplates();
        }

        renderCategories();
        renderCategoryFilter();
        updateCategoryDropdown();
        showMessage(`Category renamed from "${oldName}" to "${trimmedNew}"`, 'success');
    }
}

// Delete a category
function deleteCategory(categoryName) {
    if (categoryName === 'General') {
        showMessage('Cannot delete the General category', 'error');
        return;
    }

    if (!confirm(`Are you sure you want to delete the "${categoryName}" category? Templates in this category will be moved to "General".`)) {
        return;
    }

    // Remove category from array
    categories = categories.filter(c => c !== categoryName);
    saveCategories();

    // Move templates to General
    let updated = false;
    templates.forEach(template => {
        if (template.category === categoryName) {
            template.category = 'General';
            updated = true;
        }
    });

    if (updated) {
        saveTemplates();
        renderTemplates();
    }

    renderCategories();
    renderCategoryFilter();
    updateCategoryDropdown();
    showMessage(`Category "${categoryName}" deleted. Templates moved to General.`, 'success');
}

// Open category management modal
function openCategoryModal() {
    const modal = document.getElementById('category-modal');
    if (modal) {
        modal.classList.add('active');
        renderCategories();
    }
}

// Close category management modal
function closeCategoryModal() {
    const modal = document.getElementById('category-modal');
    if (modal) {
        modal.classList.remove('active');
    }
    // Clear the input
    const input = document.getElementById('new-category-input');
    if (input) input.value = '';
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
    
    // Category Management button
    const manageCategoriesBtn = document.getElementById('manage-categories-btn');
    if (manageCategoriesBtn) {
        manageCategoriesBtn.addEventListener('click', openCategoryModal);
    }

    // Category modal controls
    const categoryModalClose = document.getElementById('category-modal-close');
    if (categoryModalClose) {
        categoryModalClose.addEventListener('click', closeCategoryModal);
    }

    const categoryModalDone = document.getElementById('category-modal-done');
    if (categoryModalDone) {
        categoryModalDone.addEventListener('click', closeCategoryModal);
    }

    // Add new category button
    const addCategoryBtn = document.getElementById('add-category-btn');
    if (addCategoryBtn) {
        addCategoryBtn.addEventListener('click', () => {
            const input = document.getElementById('new-category-input');
            if (input && input.value.trim()) {
                addCategory(input.value);
                input.value = '';
            }
        });
    }

    // Allow Enter key to add category
    const newCategoryInput = document.getElementById('new-category-input');
    if (newCategoryInput) {
        newCategoryInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && e.target.value.trim()) {
                addCategory(e.target.value);
                e.target.value = '';
            }
        });
    }

    // Close category modal on background click
    const categoryModal = document.getElementById('category-modal');
    if (categoryModal) {
        categoryModal.addEventListener('click', (e) => {
            if (e.target.id === 'category-modal') {
                closeCategoryModal();
            }
        });
    }

    // Initialize
    DEBUG_MANAGER.log('Loading templates and categories...');
    loadCategories(); // Load categories first
    loadTemplates(); // Then load templates
    DEBUG_MANAGER.log('Initialization complete');
});