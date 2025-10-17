// Popup functionality for JIRA Template Manager
document.addEventListener('DOMContentLoaded', () => {
    console.log('Popup loaded');
    
    // Elements
    const templateList = document.getElementById('template-list');
    const templateEditor = document.getElementById('template-editor');
    const templateForm = document.getElementById('template-form');
    const createBtn = document.getElementById('create-template');
    const manageBtn = document.getElementById('manage-templates');
    const cancelEditBtn = document.getElementById('cancel-edit');
    const templateCount = document.getElementById('template-count');
    const usageCount = document.getElementById('usage-count');
    
    // State
    let templates = [];
    let editingTemplate = null;
    
    // Load templates on startup
    loadTemplates();
    loadStats();
    
    // Event Listeners
    createBtn.addEventListener('click', showCreateTemplate);
    manageBtn.addEventListener('click', openManagePage);
    cancelEditBtn.addEventListener('click', hideEditor);
    templateForm.addEventListener('submit', saveTemplate);
    
    // Footer links
    document.getElementById('help-link').addEventListener('click', (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: 'https://github.com/your-repo/jira-template-manager#help' });
    });
    
    document.getElementById('feedback-link').addEventListener('click', (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: 'https://github.com/your-repo/jira-template-manager/issues' });
    });
    
    document.getElementById('github-link').addEventListener('click', (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: 'https://github.com/your-repo/jira-template-manager' });
    });
    
    // Debug inject button
    document.getElementById('debug-inject').addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Force injecting content script...');
        
        // Get active tab
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs[0]) {
                console.log('Injecting into tab:', tabs[0].url);
                
                // Check if scripting API is available
                if (chrome.scripting && chrome.scripting.executeScript) {
                    // Try to inject content script using Manifest V3 API
                    chrome.scripting.executeScript({
                        target: { tabId: tabs[0].id },
                        files: ['content.js']
                    }).then(() => {
                        showMessage('Content script injected! Check the page.', 'success');
                        
                        // Also inject styles
                        chrome.scripting.insertCSS({
                            target: { tabId: tabs[0].id },
                            files: ['styles.css']
                        });
                    }).catch(err => {
                        console.error('Injection failed:', err);
                        showMessage(`Failed: ${err.message}`, 'error');
                    });
                } else if (chrome.tabs.executeScript) {
                    // Fallback to Manifest V2 API
                    console.log('Using fallback injection method');
                    chrome.tabs.executeScript(tabs[0].id, {
                        file: 'content.js'
                    }, (result) => {
                        if (chrome.runtime.lastError) {
                            console.error('Fallback injection failed:', chrome.runtime.lastError);
                            showMessage(`Failed: ${chrome.runtime.lastError.message}`, 'error');
                        } else {
                            showMessage('Content script injected via fallback!', 'success');
                            chrome.tabs.insertCSS(tabs[0].id, { file: 'styles.css' });
                        }
                    });
                } else {
                    console.error('No injection API available');
                    showMessage('Cannot inject - missing permissions', 'error');
                }
            }
        });
    });
    
    // Functions
    function loadTemplates() {
        chrome.storage.sync.get(['templates'], (result) => {
            templates = result.templates || [];
            updateTemplateCount();
            renderTemplateList();
        });
    }
    
    function loadStats() {
        chrome.storage.local.get(['usageStats'], (result) => {
            const stats = result.usageStats || { count: 0 };
            usageCount.textContent = stats.count;
        });
    }
    
    function updateTemplateCount() {
        templateCount.textContent = templates.length;
    }
    
    function renderTemplateList() {
        if (templates.length === 0) {
            templateList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📝</div>
                    <div class="empty-state-text">No templates yet</div>
                    <button class="btn primary" onclick="document.getElementById('create-template').click()">
                        Create your first template
                    </button>
                </div>
            `;
            return;
        }
        
        // Show only recent 3 templates
        const recentTemplates = templates.slice(-3).reverse();
        
        templateList.innerHTML = recentTemplates.map(template => `
            <div class="template-item" data-id="${template.id}">
                <div class="template-item-header">
                    <span class="template-name">${escapeHtml(template.name)}</span>
                    <span class="template-category">${escapeHtml(template.category)}</span>
                </div>
                <div class="template-preview">${getPreview(template.content)}</div>
            </div>
        `).join('');
        
        // Add click handlers
        document.querySelectorAll('.template-item').forEach(item => {
            item.addEventListener('click', () => {
                const templateId = item.dataset.id;
                const template = templates.find(t => t.id === templateId);
                if (template) {
                    editTemplate(template);
                }
            });
        });
    }
    
    function showCreateTemplate() {
        editingTemplate = null;
        document.getElementById('editor-title').textContent = 'Create New Template';
        document.getElementById('template-name').value = '';
        document.getElementById('template-category').value = 'General';
        document.getElementById('template-content').value = '';
        
        templateList.parentElement.style.display = 'none';
        document.querySelector('.quick-actions').style.display = 'none';
        document.querySelector('.stats-section').style.display = 'none';
        templateEditor.style.display = 'block';
    }
    
    function editTemplate(template) {
        editingTemplate = template;
        document.getElementById('editor-title').textContent = 'Edit Template';
        document.getElementById('template-name').value = template.name;
        document.getElementById('template-category').value = template.category;
        document.getElementById('template-content').value = template.content;
        
        templateList.parentElement.style.display = 'none';
        document.querySelector('.quick-actions').style.display = 'none';
        document.querySelector('.stats-section').style.display = 'none';
        templateEditor.style.display = 'block';
    }
    
    function hideEditor() {
        templateEditor.style.display = 'none';
        templateList.parentElement.style.display = 'block';
        document.querySelector('.quick-actions').style.display = 'grid';
        document.querySelector('.stats-section').style.display = 'grid';
    }
    
    function saveTemplate(e) {
        e.preventDefault();
        
        const template = {
            id: editingTemplate ? editingTemplate.id : Date.now().toString(),
            name: document.getElementById('template-name').value,
            category: document.getElementById('template-category').value,
            content: document.getElementById('template-content').value,
            createdAt: editingTemplate ? editingTemplate.createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        // Send message to background script
        chrome.runtime.sendMessage(
            { action: 'saveTemplate', template },
            (response) => {
                if (response && response.success) {
                    showMessage('Template saved successfully!', 'success');
                    loadTemplates();
                    hideEditor();
                } else {
                    showMessage('Failed to save template', 'error');
                }
            }
        );
    }
    
    function openManagePage() {
        // For now, just open the templates in a new tab with more options
        chrome.tabs.create({ 
            url: chrome.runtime.getURL('manage.html')
        });
    }
    
    function showMessage(text, type) {
        const message = document.createElement('div');
        message.className = `message ${type}`;
        message.textContent = text;
        
        const body = document.querySelector('.popup-body');
        body.insertBefore(message, body.firstChild);
        
        setTimeout(() => {
            message.remove();
        }, 3000);
    }
    
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    function getPreview(content) {
        // Get first line of content as preview
        const lines = content.split('\n');
        const firstContentLine = lines.find(line => 
            line.trim() && !line.startsWith('#')
        ) || lines[0] || '';
        
        return firstContentLine.substring(0, 50) + (firstContentLine.length > 50 ? '...' : '');
    }
    
    // Handle messages from content script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'templatesUpdated') {
            loadTemplates();
        }
    });
});