console.log('🚀 JIRA Template Extension - CONTENT SCRIPT STARTING 🚀');

// Check if running in extension context
if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) {
    console.error('❌ JIRA Template Extension: Not running in proper extension context');
    // Try to reinject if we're in a JIRA page
    if (window.location.href.includes('atlassian.net') || window.location.href.includes('jira')) {
        console.log('📌 Attempting to reconnect to extension...');
    }
}

// Debug helper
const DEBUG = {
    enabled: true,
    startTime: Date.now(),
    log: function(message, data = null) {
        if (!this.enabled) return;
        const elapsed = Date.now() - this.startTime;
        const prefix = `[JIRA-TEMPLATES ${elapsed}ms]`;
        if (data) console.log(`${prefix} ${message}`, data);
        else console.log(`${prefix} ${message}`);
    },
    error: function(message, error) {
        console.error(`[JIRA-TEMPLATES ERROR] ${message}`, error);
    }
};

// Config & State
const CONFIG = { 
    TEMPLATE_BTN_ID: 'jira-template-btn', 
    MODAL_ID: 'jira-template-modal' 
};
let isInitialized = false;

// Parse template content to sections with mixed content support
function parseTemplateContent(content) {
    const lines = content.split('\n');
    const sections = [];
    let currentSection = { header: '', headerLevel: 3, items: [] };

    lines.forEach(line => {
        // Keep original line for empty lines
        if (line === '' || line.trim() === '') {
            currentSection.items.push({ type: 'empty', content: '' });
            return;
        }

        const trimmed = line.trim();

        // Check for new heading syntax #1#, #2#, #3#, etc.
        const numberedHeadingMatch = trimmed.match(/^#(\d)#\s*(.*)/);
        if (numberedHeadingMatch) {
            // Save previous section if it has content
            if (currentSection.items.length > 0 || currentSection.header) {
                sections.push(currentSection);
            }
            // Start new section with specified heading level
            const level = parseInt(numberedHeadingMatch[1]);
            currentSection = {
                header: numberedHeadingMatch[2].trim(),
                headerLevel: Math.min(Math.max(level, 1), 6), // Clamp between 1-6
                items: []
            };
        }
        // Check if it's a classic markdown header (starts with ## or #)
        else if (trimmed.match(/^#{1,6}\s*/)) {
            // Save previous section if it has content
            if (currentSection.items.length > 0 || currentSection.header) {
                sections.push(currentSection);
            }
            // Count the number of # to determine level
            const hashCount = trimmed.match(/^#+/)[0].length;
            // Start new section
            currentSection = {
                header: trimmed.replace(/^#+\s*/, '').trim(),
                headerLevel: Math.min(hashCount, 6), // Max h6
                items: []
            };
        }
        // Check if line contains checkbox markers [] or [ ]
        else if (line.includes('[]') || line.includes('[ ]')) {
            // Remove the checkbox marker and any leading dash
            let taskText = line
                .replace(/^[\s-]*\[\s*\]/g, '') // Remove leading dash and checkbox
                .replace(/\[\s*\]/g, '') // Remove any other checkbox markers
                .trim();

            if (taskText) {
                currentSection.items.push({
                    type: 'checkbox',
                    content: taskText
                });
            }
        }
        // Regular text line (no checkbox)
        else {
            // Remove leading dash if present but keep the text
            let text = trimmed;
            if (text.startsWith('-')) {
                text = text.substring(1).trim();
            }

            if (text) {
                currentSection.items.push({
                    type: 'text',
                    content: text
                });
            }
        }
    });

    // Add the last section
    if (currentSection.items.length > 0 || currentSection.header) {
        sections.push(currentSection);
    }

    // If no sections were parsed, create one from all lines
    if (sections.length === 0 && content.trim()) {
        const items = [];
        lines.forEach(line => {
            if (line === '' || line.trim() === '') {
                items.push({ type: 'empty', content: '' });
            } else if (line.includes('[]') || line.includes('[ ]')) {
                let taskText = line
                    .replace(/^[\s-]*\[\s*\]/g, '')
                    .replace(/\[\s*\]/g, '')
                    .trim();
                if (taskText) {
                    items.push({ type: 'checkbox', content: taskText });
                }
            } else {
                items.push({ type: 'text', content: line.trim() });
            }
        });
        sections.push({
            header: '',
            items: items
        });
    }

    DEBUG.log('Parsed sections:', sections);
    return sections;
}

// Insert template into Atlaskit editor
function insertTemplate(sections) {
    const editor = document.querySelector('#ak-editor-textarea, [data-testid="ak-editor-textarea"]');
    if (!editor) {
        DEBUG.log('Atlaskit editor not found, using fallback');
        return insertTemplateFallback(sections);
    }

    DEBUG.log('Inserting into Atlaskit editor');

    // Clear existing content
    editor.innerHTML = '';

    sections.forEach((section, sectionIndex) => {
        // Add header if present with appropriate level
        if (section.header) {
            const headerTag = `h${section.headerLevel || 3}`;
            const headerNode = document.createElement(headerTag);
            // Adjust styling based on heading level
            const fontSize = {
                1: '24px', 2: '20px', 3: '18px',
                4: '16px', 5: '14px', 6: '12px'
            };
            const marginTop = section.headerLevel <= 2 ? '20px' : '16px';
            const marginBottom = section.headerLevel <= 2 ? '12px' : '8px';

            headerNode.style.cssText = `margin-top: ${marginTop}; margin-bottom: ${marginBottom}; font-weight: 600; font-size: ${fontSize[section.headerLevel || 3]};`;
            headerNode.textContent = section.header;
            editor.appendChild(headerNode);
        }

        // Process items in the section
        if (section.items && section.items.length > 0) {
            let checkboxContainer = null;

            section.items.forEach((item) => {
                if (item.type === 'checkbox') {
                    // Create checkbox container if needed
                    if (!checkboxContainer) {
                        checkboxContainer = document.createElement('div');
                        checkboxContainer.setAttribute('data-node-type', 'actionList');
                        checkboxContainer.style.listStyle = 'none';
                        checkboxContainer.style.paddingLeft = '0';
                        editor.appendChild(checkboxContainer);
                    }

                    const taskItem = document.createElement('div');
                    taskItem.setAttribute('data-node-type', 'taskItem');
                    taskItem.setAttribute('data-task-state', 'TODO');

                    // Create the checkbox wrapper
                    const checkboxWrap = document.createElement('span');
                    checkboxWrap.setAttribute('contenteditable', 'false');
                    checkboxWrap.className = 'task-item-checkbox-wrap';

                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkboxWrap.appendChild(checkbox);

                    // Create task content wrapper
                    const contentWrapper = document.createElement('div');
                    contentWrapper.setAttribute('data-component', 'content');

                    const taskDiv = document.createElement('div');
                    taskDiv.className = 'task-item';
                    taskDiv.textContent = item.content;

                    contentWrapper.appendChild(taskDiv);

                    // Build the complete item structure
                    taskItem.appendChild(checkboxWrap);
                    taskItem.appendChild(contentWrapper);
                    checkboxContainer.appendChild(taskItem);
                }
                else if (item.type === 'text') {
                    // End checkbox container if we have one
                    checkboxContainer = null;

                    // Add regular text as paragraph
                    const textNode = document.createElement('p');
                    textNode.textContent = item.content;
                    textNode.style.cssText = 'margin: 8px 0;';
                    editor.appendChild(textNode);
                }
                else if (item.type === 'empty') {
                    // End checkbox container if we have one
                    checkboxContainer = null;

                    // For empty lines, use a single space in a paragraph to create proper spacing
                    // Don't use <br> as it might create double spacing
                    const spacer = document.createElement('p');
                    spacer.innerHTML = '&nbsp;'; // Non-breaking space
                    spacer.style.cssText = 'margin: 0; padding: 0; height: 0.5em;';
                    editor.appendChild(spacer);
                }
            });
        }
    });

    // Trigger events to notify JIRA
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
    editor.dispatchEvent(new Event('blur', { bubbles: true }));
    editor.focus();

    DEBUG.log('✅ Template inserted into Atlaskit editor');
}

// Fallback for classic textarea or when Atlaskit doesn't work properly
function insertTemplateFallback(sections) {
    DEBUG.log('Using fallback insertion method');

    const fallbackSelectors = [
        '[name="description"]',
        '#description',
        'textarea[aria-label*="Description"]',
        '.aui-field-wikiedit',
        '[data-testid="issue.fields.description"]',
        'textarea'
    ];

    // Build markdown-style text with mixed content support
    const textLines = [];

    sections.forEach(s => {
        if (s.header) {
            // Use appropriate JIRA wiki markup for heading level
            const jiraHeading = `h${s.headerLevel || 3}. ${s.header}`;
            textLines.push(jiraHeading);
            textLines.push(''); // Single empty line after header
        }
        if (s.items && s.items.length > 0) {
            s.items.forEach(item => {
                if (item.type === 'checkbox') {
                    textLines.push(`* [ ] ${item.content}`);
                } else if (item.type === 'text') {
                    textLines.push(item.content);
                } else if (item.type === 'empty') {
                    textLines.push(''); // Single empty line
                }
            });
        }
    });

    const textValue = textLines.join('\n');

    DEBUG.log('Fallback text to insert:', textValue.substring(0, 100) + '...');

    // Try to find and fill textarea
    for (const sel of fallbackSelectors) {
        const field = document.querySelector(sel);
        if (field) {
            // Check if it's visible
            if (field.offsetParent === null) continue;

            field.value = textValue;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
            field.focus();
            DEBUG.log(`✅ Template applied to fallback field: ${sel}`);
            return true;
        }
    }

    // If no textarea found, try to use the rich text editor
    const richEditor = document.querySelector('[contenteditable="true"]');
    if (richEditor) {
        DEBUG.log('Found contenteditable editor');

        // Build HTML content with mixed content support
        let htmlContent = '';
        sections.forEach(section => {
            if (section.header) {
                const headerTag = `h${section.headerLevel || 3}`;
                htmlContent += `<${headerTag}>${section.header}</${headerTag}>`;
            }
            if (section.items && section.items.length > 0) {
                let inTaskList = false;
                section.items.forEach(item => {
                    if (item.type === 'checkbox') {
                        if (!inTaskList) {
                            htmlContent += '<ul class="task-list">';
                            inTaskList = true;
                        }
                        htmlContent += `<li><input type="checkbox" /> ${item.content}</li>`;
                    } else {
                        if (inTaskList) {
                            htmlContent += '</ul>';
                            inTaskList = false;
                        }
                        if (item.type === 'text') {
                            htmlContent += `<p>${item.content}</p>`;
                        } else if (item.type === 'empty') {
                            // Skip empty lines in HTML - paragraph spacing is sufficient
                            // Adding <br/> would create double spacing
                        }
                    }
                });
                if (inTaskList) {
                    htmlContent += '</ul>';
                }
            }
        });

        richEditor.innerHTML = htmlContent;
        richEditor.dispatchEvent(new Event('input', { bubbles: true }));
        richEditor.dispatchEvent(new Event('change', { bubbles: true }));
        richEditor.focus();
        DEBUG.log('✅ Template applied to contenteditable');
        return true;
    }

    DEBUG.log('⚠ No suitable editor field found for template');
    return false;
}

// Prefill summary field
function prefillSummary(summaryText) {
    if (!summaryText) return;
    
    const summarySelectors = [
        '#summary-field',
        'input[name="summary"]',
        '[data-testid="issue.fields.summary"]',
        'input[id*="summary"]'
    ];
    
    for (const selector of summarySelectors) {
        const summaryField = document.querySelector(selector);
        if (summaryField) {
            summaryField.value = summaryText;
            summaryField.dispatchEvent(new Event('input', { bubbles: true }));
            summaryField.dispatchEvent(new Event('change', { bubbles: true }));
            DEBUG.log(`✅ Summary prefilled: ${summaryText}`);
            return;
        }
    }
    
    DEBUG.log('⚠ Summary field not found');
}

// Apply template from stored template object
function applyStoredTemplate(template) {
    DEBUG.log('Applying stored template:', template.name);
    
    // Prefill summary if provided
    if (template.summary) {
        prefillSummary(template.summary);
    }
    
    // Parse content
    const sections = parseTemplateContent(template.content);
    DEBUG.log('Parsed sections:', sections.length);
    
    // Try different insertion methods
    const success = tryAtlaskitInsertion(sections) || 
                    tryProseMirrorInsertion(sections) ||
                    insertTemplateFallback(sections);
    
    if (success) {
        DEBUG.log('✅ Template applied successfully');
    } else {
        DEBUG.error('Failed to apply template');
        alert('Could not insert template. Please try copying manually or check if you are on the issue create/edit page.');
    }
}

// Try inserting using Atlaskit editor
function tryAtlaskitInsertion(sections) {
    // Try multiple selectors for Atlaskit editor
    const editorSelectors = [
        '#ak-editor-textarea',
        '[data-testid="ak-editor-textarea"]',
        '.ak-editor-content-area',
        '[contenteditable="true"][role="textbox"]'
    ];

    let editor = null;
    for (const selector of editorSelectors) {
        editor = document.querySelector(selector);
        if (editor) {
            DEBUG.log(`Found Atlaskit editor with selector: ${selector}`);
            break;
        }
    }

    if (!editor) return false;

    DEBUG.log('Trying Atlaskit insertion');

    // Clear existing content
    editor.innerHTML = '';

    sections.forEach((section, sectionIndex) => {
        // Add header if present with appropriate level
        if (section.header) {
            const headerTag = `h${section.headerLevel || 3}`;
            const headerNode = document.createElement(headerTag);
            headerNode.textContent = section.header;
            editor.appendChild(headerNode);
        }

        // Process items with mixed content support
        if (section.items && section.items.length > 0) {
            let checkboxContainer = null;

            section.items.forEach(item => {
                if (item.type === 'checkbox') {
                    // Create or reuse checkbox container
                    if (!checkboxContainer) {
                        checkboxContainer = document.createElement('div');
                        checkboxContainer.setAttribute('data-node-type', 'actionList');
                        checkboxContainer.style.listStyle = 'none';
                        checkboxContainer.style.paddingLeft = '0';
                        editor.appendChild(checkboxContainer);
                    }

                    const taskItem = document.createElement('div');
                    taskItem.setAttribute('data-node-type', 'taskItem');
                    taskItem.setAttribute('data-task-state', 'TODO');
                    taskItem.innerHTML = `
                        <span contenteditable="false" class="task-item-checkbox-wrap">
                            <input type="checkbox"/>
                        </span>
                        <div data-component="content">
                            <div class="task-item">${item.content}</div>
                        </div>
                    `;
                    checkboxContainer.appendChild(taskItem);
                } else if (item.type === 'text') {
                    checkboxContainer = null; // End checkbox container
                    const textNode = document.createElement('p');
                    textNode.textContent = item.content;
                    editor.appendChild(textNode);
                } else if (item.type === 'empty') {
                    checkboxContainer = null; // End checkbox container
                    // Don't add anything for empty lines - let natural spacing work
                    // This prevents double spacing
                }
            });
        }
    });

    // Trigger events
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
    editor.dispatchEvent(new Event('blur', { bubbles: true }));

    DEBUG.log('✅ Template inserted via Atlaskit method');
    return true;
}

// Try inserting using ProseMirror (newer JIRA editor)
function tryProseMirrorInsertion(sections) {
    const pmEditor = document.querySelector('.ProseMirror, [class*="ProseMirror"], .ak-editor-content-area');
    if (!pmEditor) return false;

    DEBUG.log('Found ProseMirror editor');

    // Clear existing content
    pmEditor.innerHTML = '';

    sections.forEach(section => {
        if (section.header) {
            const headerTag = `h${section.headerLevel || 3}`;
            const header = document.createElement(headerTag);
            header.textContent = section.header;
            pmEditor.appendChild(header);
        }

        if (section.items && section.items.length > 0) {
            let taskList = null;

            section.items.forEach(item => {
                if (item.type === 'checkbox') {
                    // Create task list if needed
                    if (!taskList) {
                        taskList = document.createElement('div');
                        taskList.setAttribute('data-node-type', 'actionList');
                        pmEditor.appendChild(taskList);
                    }

                    const taskItem = document.createElement('div');
                    taskItem.setAttribute('data-node-type', 'taskItem');
                    taskItem.setAttribute('data-task-state', 'TODO');
                    taskItem.innerHTML = `
                        <span contenteditable="false" class="task-item-checkbox-wrap">
                            <input type="checkbox"/>
                        </span>
                        <div data-component="content">
                            <div class="task-item">${item.content}</div>
                        </div>
                    `;
                    taskList.appendChild(taskItem);
                } else if (item.type === 'text') {
                    taskList = null; // End task list
                    const textNode = document.createElement('p');
                    textNode.textContent = item.content;
                    pmEditor.appendChild(textNode);
                } else if (item.type === 'empty') {
                    taskList = null; // End task list
                    // Skip empty lines - natural spacing between elements is sufficient
                }
            });
        }
    });

    pmEditor.dispatchEvent(new Event('input', { bubbles: true }));
    pmEditor.focus();

    DEBUG.log('✅ Template inserted into ProseMirror');
    return true;
}

// Load and show templates in modal
function showTemplateModal() {
    // Check if chrome.storage is available
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        DEBUG.error('Chrome storage API not available');
        alert('Unable to access templates. Please reload the page and try again.');
        return;
    }

    try {
        chrome.storage.local.get(['jiraTemplates'], (result) => {
            if (chrome.runtime.lastError) {
                DEBUG.error('Error accessing storage:', chrome.runtime.lastError);
                alert('Error loading templates. Please try again.');
                return;
            }

            const templates = result.jiraTemplates || [];

            if (templates.length === 0) {
                alert('No templates found. Create templates in the extension popup first.');
                return;
            }

            createTemplateModal(templates);
        });
    } catch (error) {
        DEBUG.error('Failed to load templates:', error);
        alert('Error loading templates. Please check if the extension is properly installed.');
    }
}

// Create modal with template list
function createTemplateModal(templates) {
    // Remove existing modal if present
    const existingModal = document.getElementById(CONFIG.MODAL_ID);
    if (existingModal) {
        existingModal.remove();
    }

    const modal = document.createElement('div');
    modal.id = CONFIG.MODAL_ID;
    modal.style.cssText = `
        display: flex;
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background-color: rgba(0,0,0,0.5);
        align-items: center;
        justify-content: center;
        z-index: 999999;
    `;

    const templateButtons = templates.map(template => `
        <button 
            class="template-option" 
            data-template-id="${template.id}"
            style="
                padding: 12px 16px;
                margin: 6px 0;
                background: white;
                border: 1px solid #ddd;
                border-radius: 4px;
                cursor: pointer;
                text-align: left;
                width: 100%;
                transition: background 0.2s;
            "
            onmouseover="this.style.background='#f4f5f7'"
            onmouseout="this.style.background='white'"
        >
            <div style="font-weight: 600; margin-bottom: 4px;">${template.name}</div>
            <div style="font-size: 12px; color: #6b778c;">${template.category}</div>
            ${template.summary ? `<div style="font-size: 11px; color: #8993a4; margin-top: 4px;">Summary: ${template.summary}</div>` : ''}
        </button>
    `).join('');

    modal.innerHTML = `
        <div style="
            background: white;
            border-radius: 12px;
            padding: 20px;
            width: 450px;
            max-height: 80vh;
            overflow: auto;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        ">
            <h2 style="margin-bottom: 16px; color: #172b4d;">Select Template</h2>
            <div style="margin-bottom: 12px;">
                ${templateButtons}
            </div>
            <button 
                id="jira-modal-close" 
                style="
                    width: 100%;
                    padding: 10px;
                    margin-top: 12px;
                    background: #f4f5f7;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    cursor: pointer;
                "
            >Cancel</button>
        </div>
    `;

    document.body.appendChild(modal);

    // Add click handlers for template buttons
    modal.querySelectorAll('.template-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const templateId = btn.getAttribute('data-template-id');
            const template = templates.find(t => t.id === templateId);
            if (template) {
                applyStoredTemplate(template);
                
                // Increment usage count
                template.usageCount = (template.usageCount || 0) + 1;
                chrome.storage.local.set({ jiraTemplates: templates });
                
                closeTemplateModal();
            }
        });
    });

    modal.querySelector('#jira-modal-close').addEventListener('click', closeTemplateModal);
    
    // Close on background click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeTemplateModal();
        }
    });
}

// Close modal
function closeTemplateModal() {
    const modal = document.getElementById(CONFIG.MODAL_ID);
    if (modal) modal.remove();
}

// Inject floating template button
function injectTemplateButton() {
    // Remove existing button if present
    const existingBtn = document.getElementById(CONFIG.TEMPLATE_BTN_ID);
    if (existingBtn) {
        existingBtn.remove();
    }

    const btn = document.createElement('button');
    btn.id = CONFIG.TEMPLATE_BTN_ID;
    btn.innerHTML = `📋 Templates`;
    btn.style.cssText = `
        position: fixed !important;
        bottom: 30px !important;
        right: 30px !important;
        z-index: 2147483647 !important;
        padding: 12px 20px !important;
        background: #667eea !important;
        color: white !important;
        border: none !important;
        border-radius: 50px !important;
        cursor: pointer !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
        transition: all 0.2s !important;
        pointer-events: auto !important;
        opacity: 1 !important;
        visibility: visible !important;
        display: block !important;
    `;

    // Add click handler with event capturing to ensure it fires
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        DEBUG.log('Template button clicked - event captured');
        showTemplateModal();
    }, true);

    // Add hover effects
    btn.addEventListener('mouseenter', () => {
        btn.style.transform = 'scale(1.05)';
        btn.style.boxShadow = '0 6px 16px rgba(0,0,0,0.2)';
        btn.style.background = '#764ba2';
    });

    btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'scale(1)';
        btn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        btn.style.background = '#667eea';
    });

    // Add to body
    document.body.appendChild(btn);

    // Verify button is clickable
    setTimeout(() => {
        const testBtn = document.getElementById(CONFIG.TEMPLATE_BTN_ID);
        if (testBtn) {
            DEBUG.log('✅ Template button injected and verified');
            // Force button to top layer
            testBtn.style.zIndex = '2147483647';
        } else {
            DEBUG.error('Template button not found after injection');
        }
    }, 100);
}

// Initialize extension
function initializeExtension() {
    if (isInitialized) return;
    DEBUG.log('🚀 Initializing extension...');
    injectTemplateButton();
    isInitialized = true;
}

// URL change detection
let lastUrl = location.href;
const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
        lastUrl = location.href;
        isInitialized = false;
        setTimeout(initializeExtension, 500);
    }
});
observer.observe(document, { subtree: true, childList: true });

// Run
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeExtension);
} else {
    setTimeout(initializeExtension, 500);
}

// Keyboard shortcut: Ctrl+Shift+T opens template modal
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === 'T') {
        DEBUG.log('⌨️ Ctrl+Shift+T pressed — opening template modal');
        showTemplateModal();
    }
});

// Message listener (from popup/background)
if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
        DEBUG.log('📨 Message received:', req);

        // Respond to ping requests to verify content script is loaded
        if (req.action === 'ping') {
            sendResponse({ status: 'pong' });
            return true;
        }

        if (req.action === 'forceInit') {
            initializeExtension();
            sendResponse({ status: 'initializing' });
            return true;
        }

        if (req.action === 'applyStoredTemplate' && req.template) {
            applyStoredTemplate(req.template);
            sendResponse({ status: 'template applied' });
            return true;
        }

        return true;
    });
} else {
    DEBUG.error('Chrome runtime messaging not available');
}