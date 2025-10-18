console.log('Popup script loaded');

let templates = [];

// Load templates from chrome.storage
function loadTemplates() {
    chrome.storage.local.get(['jiraTemplates'], (result) => {
        templates = result.jiraTemplates || [];
        console.log('Loaded templates:', templates.length);
        renderTemplates();
    });
}

// Render templates in popup
function renderTemplates() {
    const container = document.getElementById('templates-container');
    
    if (templates.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div class="empty-state-text">No templates yet</div>
                <button class="btn" id="create-first-btn">Create First Template</button>
            </div>
        `;
        
        document.getElementById('create-first-btn')?.addEventListener('click', openManagePage);
        return;
    }
    
    container.innerHTML = templates.map(template => `
        <div class="template-item" data-template-id="${template.id}">
            <div class="template-name">${template.name}</div>
            <div class="template-category">${template.category}</div>
            ${template.summary ? `<div class="template-summary">Summary: ${template.summary}</div>` : ''}
        </div>
    `).join('');
    
    // Add click handlers
    document.querySelectorAll('.template-item').forEach(item => {
        item.addEventListener('click', () => {
            const templateId = item.dataset.templateId;
            applyTemplate(templateId);
        });
    });
}

// Apply template by sending message to content script
function applyTemplate(templateId) {
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        console.error('Template not found:', templateId);
        return;
    }
    
    console.log('Applying template:', template.name);
    
    // Get current tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) {
            console.error('No active tab found');
            return;
        }
        
        // Send message to content script to apply template
        chrome.tabs.sendMessage(tabs[0].id, {
            action: 'applyStoredTemplate',
            template: template
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.error('Error sending message:', chrome.runtime.lastError);
                // Try to inject content script if not already present
                chrome.scripting.executeScript({
                    target: { tabId: tabs[0].id },
                    files: ['content.js']
                }, () => {
                    // Retry after injection
                    setTimeout(() => {
                        chrome.tabs.sendMessage(tabs[0].id, {
                            action: 'applyStoredTemplate',
                            template: template
                        });
                    }, 500);
                });
            } else {
                console.log('Template applied successfully');
                
                // Increment usage count
                template.usageCount = (template.usageCount || 0) + 1;
                saveTemplates();
                
                // Close popup
                window.close();
            }
        });
    });
}

// Save templates to chrome.storage
function saveTemplates() {
    chrome.storage.local.set({ jiraTemplates: templates }, () => {
        console.log('Templates saved');
    });
}

// Open manage page
function openManagePage() {
    chrome.tabs.create({ url: 'manage.html' });
}

// Event listeners
document.getElementById('manage-btn').addEventListener('click', openManagePage);
document.getElementById('refresh-btn').addEventListener('click', loadTemplates);

// Initial load
loadTemplates();