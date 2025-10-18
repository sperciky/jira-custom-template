console.log('🚀🚀🚀 JIRA Template Extension - CONTENT SCRIPT STARTING 🚀🚀🚀');
console.log('Current URL:', window.location.href);
console.log('Current Domain:', window.location.hostname);
console.log('Current Path:', window.location.pathname);
console.log('Page Title:', document.title);

// --------------------------
// Debug helper
// --------------------------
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

// --------------------------
// Config & State
// --------------------------
const CONFIG = { TEMPLATE_BTN_ID: 'jira-template-btn', MODAL_ID: 'jira-template-modal' };
let isInitialized = false;

// --------------------------
// Templates
// --------------------------
const TEMPLATES = {
    template1: {
        title: "Error Diagnose of an error",
        sections: [
            { header: "", tasks: ["Include a brief description of the error"] },
            { header: "Development Phase", tasks: ["Product manager / team contacted (include name or channel)", "Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)", "Developers let us know about finished development"] },
            { header: "Implementation & Testing", tasks: ["GTM check of implementation", "Returned to Developers for update (if needed)", "Confirmed implementation to developers", "Error solved"] }
        ]
    },
    template2: {
        title: "New Measurement Request",
        sections: [
            { header: "Project Management & Planning", tasks: ["Obtained information from product manager", "Clarified the deadline", "Created Datalayer.push specification (include link to CODA)"] },
            { header: "Development Phase", tasks: ["Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)", "Developers let us know about finished development"] },
            { header: "Implementation & Testing", tasks: ["GTM Implementation created", "GTM check of implementation", "Returned to Developers for update (if needed)", "Confirmed implementation to developers"] },
            { header: "Release", tasks: ["GTM Measurement Released to production"] }
        ]
    },
    template3: {
        title: "Update Template",
        sections: [
            { header: "Project Management & Planning", tasks: ["Obtained information from product manager (team leader)", "Clarified the deadline", "Created Datalayer.push specification (include link to CODA specification)"] },
            { header: "Development Phase", tasks: ["Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)", "Developers let us know about finished development"] },
            { header: "Implementation & Testing", tasks: ["GTM Implementation created", "GTM check of implementation", "Returned to Developers for update (if needed), describe the error", "Confirmed implementation to developers"] },
            { header: "Release", tasks: ["GTM Measurement Released to production"] }
        ]
    }
};

// --------------------------
// Wait for element
// --------------------------
function waitForElement(selector, timeout = 10000) {
    DEBUG.log(`⏳ Waiting for element: ${selector}`);
    return new Promise((resolve, reject) => {
        const startTime = Date.now();
        const check = () => {
            const el = document.querySelector(selector);
            if (el) resolve(el);
            else if (Date.now() - startTime > timeout) reject(new Error(`Timeout waiting for ${selector}`));
            else setTimeout(check, 100);
        };
        check();
    });
}

// --------------------------
// Insert template into Atlaskit editor
// --------------------------
function insertTemplate(template) {
    const editor = document.querySelector('#ak-editor-textarea');
    if (!editor) return insertTemplateFallback(template);

    template.sections.forEach(section => {
        if (section.header) {
            const headerNode = document.createElement('h3');
            headerNode.style.marginTop = '12px';
            headerNode.style.marginBottom = '4px';
            headerNode.textContent = section.header;
            editor.appendChild(headerNode);
        }
    
        // Create one container per section
        const container = document.createElement('div');
        container.setAttribute('data-node-type', 'actionList');
        container.style.listStyle = 'none';
        container.style.paddingLeft = '0';
    
        section.tasks.forEach(task => {
            const item = document.createElement('div');
            item.setAttribute('data-node-type', 'taskItem');
            item.setAttribute('data-task-state', 'TODO');
            item.innerHTML = `
                <span contenteditable="false" class="task-item-checkbox-wrap">
                    <input type="checkbox"/>
                </span>
                <div data-component="content">
                    <div class="task-item">${task}</div>
                </div>
            `;
            container.appendChild(item);
        });
    
        // Append the section container once
        editor.appendChild(container);
    });
    

    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
    editor.dispatchEvent(new Event('blur', { bubbles: true }));
    DEBUG.log('✅ Template inserted with headers', template.title);
}

// --------------------------
// Fallback for classic textarea
// --------------------------
function insertTemplateFallback(template) {
    const fallbackSelectors = [
        '[name="description"]', '#description', 'textarea[aria-label*="Description"]',
        '.aui-field-wikiedit', '[data-testid="issue.fields.description"]'
    ];
    let applied = false;

    const textValue = template.sections.map(s => {
        let sectionText = s.header ? `${s.header}:\n` : '';
        sectionText += s.tasks.map(t => `- [ ] ${t}`).join('\n');
        return sectionText;
    }).join('\n\n');

    for (const sel of fallbackSelectors) {
        const field = document.querySelector(sel);
        if (field) {
            field.value = textValue;
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
            DEBUG.log(`✅ Template applied to fallback field: ${sel}`);
            applied = true;
            break;
        }
    }
    if (!applied) DEBUG.log('❌ No suitable editor field found for template');
}

// --------------------------
// Apply template
// --------------------------
function applyTemplate(key) {
    const template = TEMPLATES[key];
    if (!template) return DEBUG.error(`Template key "${key}" not found.`);

    prefillSummary(key);

    const editorSelector = '#ak-editor-textarea, [data-testid="ak-editor-textarea"]';
    const editor = document.querySelector(editorSelector);
    if (editor) insertTemplate(template);
    else insertTemplateFallback(template);
}

// --------------------------
// Prefill summary field
// --------------------------
function prefillSummary(templateType) {
    const summaryField = document.querySelector('#summary-field, input[name="summary"]');
    if (!summaryField) return DEBUG.error('Summary field not found');

    let summaryText = '';
    switch(templateType) {
        case 'template1':
            summaryText = 'Opravit mereni';
            break;
        case 'template2':
            summaryText = 'Nove mereni';
            break;
        case 'template3':
            summaryText = 'Zmena v mereni';
            break;
    }

    summaryField.value = summaryText;
    summaryField.dispatchEvent(new Event('input', { bubbles: true }));
    summaryField.dispatchEvent(new Event('change', { bubbles: true }));
    DEBUG.log(`✅ Summary prefilled: ${summaryText}`);
}

// --------------------------
// Modal with 3 template buttons
// --------------------------
function showTemplateModal() {
    if (document.getElementById(CONFIG.MODAL_ID)) {
        document.getElementById(CONFIG.MODAL_ID).style.display = 'flex';
        return;
    }

    const modal = document.createElement('div');
    modal.id = CONFIG.MODAL_ID;
    modal.style.cssText = `
        display: flex; position: fixed; top:0; left:0; right:0; bottom:0;
        background-color: rgba(0,0,0,0.5); align-items:center; justify-content:center; z-index:999999;
    `;

    modal.innerHTML = `
        <div style="background:white; border-radius:12px; padding:20px; width:450px; max-height:80vh; overflow:auto; display:flex; flex-direction:column; gap:10px;">
            <h2>Insert Template</h2>
            <button data-template="template1">Template 1 - Error Diagnose</button>
            <button data-template="template2">Template 2 - New Measurement Request</button>
            <button data-template="template3">Template 3 - Update Template</button>
            <button id="jira-modal-close" style="margin-top:20px;">Cancel</button>
        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelectorAll('button[data-template]').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.getAttribute('data-template');
            applyTemplate(key);
            closeTemplateModal();
        });
    });

    
    modal.querySelector('#jira-modal-close').addEventListener('click', closeTemplateModal);
}

// --------------------------
// Close modal
// --------------------------
function closeTemplateModal() {
    const modal = document.getElementById(CONFIG.MODAL_ID);
    if (modal) modal.style.display = 'none';
}

// --------------------------
// Inject floating template button
// --------------------------
function injectTemplateButton() {
    if (document.getElementById(CONFIG.TEMPLATE_BTN_ID)) return;

    const btn = document.createElement('button');
    btn.id = CONFIG.TEMPLATE_BTN_ID;
    btn.innerHTML = `📋 Templates`;
    btn.style.cssText = `
        position: fixed; bottom: 30px; right: 30px; z-index: 999999;
        padding: 12px 20px; background: #667eea; color: white;
        border: none; border-radius: 50px; cursor: pointer; font-size: 14px;
    `;
    btn.addEventListener('click', () => {
        DEBUG.log('Template button clicked');
        showTemplateModal();
    });
    document.body.appendChild(btn);
    DEBUG.log('✅ Template button injected');
}

// --------------------------
// Initialize extension
// --------------------------
function initializeExtension() {
    if (isInitialized) return;
    DEBUG.log('🚀 Initializing extension...');
    injectTemplateButton();
    isInitialized = true;
}

// --------------------------
// URL change detection
// --------------------------
let lastUrl = location.href;
const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
        lastUrl = location.href;
        isInitialized = false;
        setTimeout(initializeExtension, 500);
    }
});
observer.observe(document, { subtree: true, childList: true });

// --------------------------
// Run
// --------------------------
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeExtension);
} else {
    setTimeout(initializeExtension, 500);
}

// --------------------------
// Keyboard shortcut: Ctrl+Shift+T opens template modal
// --------------------------
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === 'T') {
        DEBUG.log('⌨️ Ctrl+Shift+T pressed — opening template modal');
        showTemplateModal();
    }
});

// --------------------------
// Message listener (from popup/background)
chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
    DEBUG.log('📨 Message received:', req);
    if (req.action === 'forceInit') {
        initializeExtension();
        sendResponse({ status: 'initializing' });
        return true;
    }
    if (req.action === 'applyTemplate' && req.templateKey) {
        applyTemplate(req.templateKey);
        sendResponse({ status: 'template applied' });
        return true;
    }
});
