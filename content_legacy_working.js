
// Debug helper
const DEBUG = {
    enabled: true,
    log: function(message, data = null) {
        if (!this.enabled) return;
        const prefix = '[JIRA-TEMPLATES-LEGACY]';
        if (data) console.log(`${prefix} ${message}`, data);
        else console.log(`${prefix} ${message}`);
    },
    error: function(message, error) {
        console.error(`[JIRA-TEMPLATES-LEGACY ERROR] ${message}`, error);
    }
};

// --------------------------
// Config and State
// --------------------------
const CONFIG = { TEMPLATE_BTN_ID: 'jira-template-btn', MODAL_ID: 'jira-template-modal' };
let isInitialized = false;

// --------------------------
// Templates
// --------------------------
const TEMPLATES = {
    errorDiagnose: [
        "Include a brief description of the error",
        "Product manager / team contacted (include name or channel)",
        "Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)",
        "Developers let us know about finished development",
        "GTM check of implementation",
        "Returned to Developers for update (if needed)",
        "Confirmed implementation to developers",
        "Error solved"
    ],
    newMeasurement: [
        "Obtained information from product manager",
        "Clarified the deadline",
        "Created Datalayer.push specification (include link to CODA)",
        "Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)",
        "Developers let us know about finished development",
        "GTM Implementation created",
        "GTM check of implementation",
        "Returned to Developers for update (if needed)",
        "Confirmed implementation to developers",
        "GTM Measurement Released to production"
    ],
    emptyTemplate: [
        "Obtained information from product manager (team leader)",
        "Clarified the deadline",
        "Created Datalayer.push specification (include link to CODA specification)",
        "Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)",
        "Developers let us know about finished development",
        "GTM Implementation created",
        "GTM check of implementation",
        "Returned to Developers for update (if needed), describe the error",
        "Confirmed implementation to developers",
        "GTM Measurement Released to production"
    ]
};

// --------------------------
// Utility: Wait for element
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
// Insert checklist helper
// --------------------------
function insertChecklist(tasks) {
    const editor = document.querySelector('#ak-editor-textarea');
    if (!editor) return DEBUG.error('Editor not found, checklist not inserted.');

    const container = document.createElement('div');
    container.setAttribute('data-node-type', 'actionList');
    container.style.listStyle = 'none';
    container.style.paddingLeft = '0';

    tasks.forEach(text => {
        const item = document.createElement('div');
        item.setAttribute('data-node-type', 'taskItem');
        item.setAttribute('data-task-state', 'TODO');
        item.innerHTML = `
            <span contenteditable="false" class="task-item-checkbox-wrap">
                <input type="checkbox"/>
            </span>
            <div data-component="content">
                <div class="task-item">${text}</div>
            </div>
        `;
        container.appendChild(item);
    });

    editor.appendChild(container);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));
    editor.dispatchEvent(new Event('blur', { bubbles: true }));
    DEBUG.log('✅ Checklist inserted', tasks);
}

// --------------------------
// Show template selection modal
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
        <div style="background:white; border-radius:12px; padding:20px; width:400px; max-height:80vh; overflow:auto; display:flex; flex-direction:column;">
            <h2>Select Template</h2>
            <button data-template="errorDiagnose">Error Diagnose</button>
            <button data-template="newMeasurement">New Measurement Request</button>
            <button data-template="emptyTemplate">Empty Template</button>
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
// Close template modal
// --------------------------
function closeTemplateModal() {
    const modal = document.getElementById(CONFIG.MODAL_ID);
    if (modal) modal.style.display = 'none';
}

// --------------------------
// Apply template
// --------------------------
function applyTemplate(key) {
    const tasks = TEMPLATES[key];
    if (!tasks) return DEBUG.error(`Template key "${key}" not found.`);

    const editorSelector = '#ak-editor-textarea, [data-testid="ak-editor-textarea"]';
    const editor = document.querySelector(editorSelector);
    if (editor) {
        insertChecklist(tasks);
        return;
    }

    // Fallback to classic textarea
    const fallbackSelectors = [
        '[name="description"]', '#description', 'textarea[aria-label*="Description"]',
        '.aui-field-wikiedit', '[data-testid="issue.fields.description"]'
    ];
    let applied = false;
    for (const sel of fallbackSelectors) {
        const field = document.querySelector(sel);
        if (field) {
            field.value = tasks.map(t => `- [ ] ${t}`).join('\n');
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
// Initialize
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
// Keyboard shortcut: Ctrl+Shift+T opens modal
// --------------------------
document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === 'T') {
        DEBUG.log('⌨️ Ctrl+Shift+T pressed — opening template modal');
        showTemplateModal();
    }
});

// --------------------------
// Message listener
// --------------------------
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
