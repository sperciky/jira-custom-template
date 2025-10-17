console.log('🎯 JIRA Template Extension loaded successfully!');

// Configuration
const CONFIG = {
  RETRY_DELAY: 100,
  MAX_RETRIES: 50,
  TEMPLATE_BTN_ID: 'jira-template-btn',
  MODAL_ID: 'jira-template-modal'
};

// State management
let isInitialized = false;
let currentContext = null;

// Utility: Wait for element to appear in DOM
function waitForElement(selector, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    
    const checkElement = () => {
      const element = document.querySelector(selector);
      if (element) {
        console.log(`✅ Found element: ${selector}`);
        resolve(element);
      } else if (Date.now() - startTime > timeout) {
        console.warn(`⏱️ Timeout waiting for: ${selector}`);
        reject(new Error(`Element ${selector} not found after ${timeout}ms`));
      } else {
        setTimeout(checkElement, CONFIG.RETRY_DELAY);
      }
    };
    
    checkElement();
  });
}

// Detect JIRA context (create issue, edit issue, view issue)
function detectJiraContext() {
  const url = window.location.href;
  const pathname = window.location.pathname;
  
  // Check different JIRA contexts
  const contexts = {
    createIssue: {
      check: () => {
        return url.includes('/create') || 
               document.querySelector('[data-testid="issue-create.ui.modal"]') ||
               document.querySelector('[data-testid="issue-create.modal.create-form"]') ||
               document.querySelector('#create-issue-dialog') ||
               pathname.includes('/secure/CreateIssue');
      },
      name: 'CREATE_ISSUE'
    },
    viewIssue: {
      check: () => {
        return pathname.includes('/browse/') ||
               document.querySelector('[data-testid="issue.views.issue-base.foundation.summary.heading"]');
      },
      name: 'VIEW_ISSUE'
    },
    editIssue: {
      check: () => {
        return url.includes('/edit') ||
               document.querySelector('[data-testid="issue-edit.ui.modal"]');
      },
      name: 'EDIT_ISSUE'
    }
  };
  
  for (const [key, context] of Object.entries(contexts)) {
    if (context.check()) {
      console.log(`📍 Context detected: ${context.name}`);
      return context.name;
    }
  }
  
  return null;
}

// Initialize extension based on context
async function initializeExtension() {
  if (isInitialized) {
    console.log('🔄 Extension already initialized');
    return;
  }
  
  const context = detectJiraContext();
  if (!context) {
    console.log('⏸️ Not in a relevant JIRA context');
    return;
  }
  
  currentContext = context;
  console.log(`🚀 Initializing extension for context: ${context}`);
  
  // Context-specific initialization
  switch (context) {
    case 'CREATE_ISSUE':
    case 'EDIT_ISSUE':
      await injectTemplateButton();
      break;
    case 'VIEW_ISSUE':
      await initializeCheckboxTracker();
      break;
    default:
      console.log('No specific initialization for this context');
  }
  
  isInitialized = true;
}

// Inject template button for create/edit contexts
async function injectTemplateButton() {
  try {
    // Check if button already exists
    if (document.getElementById(CONFIG.TEMPLATE_BTN_ID)) {
      console.log('Template button already exists');
      return;
    }
    
    // Wait for description field to ensure page is loaded
    const descFieldSelectors = [
      '[name="description"]',
      '[data-testid="issue.fields.description"]',
      '#description-wiki-edit',
      '[data-field-id="description"]'
    ];
    
    let descriptionField = null;
    for (const selector of descFieldSelectors) {
      try {
        descriptionField = await waitForElement(selector, 3000);
        if (descriptionField) break;
      } catch (e) {
        // Try next selector
      }
    }
    
    if (!descriptionField) {
      console.warn('Description field not found, placing button anyway');
    }
    
    // Create floating template button
    const templateBtn = document.createElement('button');
    templateBtn.id = CONFIG.TEMPLATE_BTN_ID;
    templateBtn.innerHTML = `
      <span style="margin-right: 5px;">📋</span>
      Templates
    `;
    templateBtn.className = 'jira-template-btn';
    templateBtn.setAttribute('title', 'Insert template');
    
    // Add click handler
    templateBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openTemplateSelector();
    });
    
    // Append to body for floating position
    document.body.appendChild(templateBtn);
    
    console.log('✅ Template button injected successfully');
  } catch (error) {
    console.error('❌ Failed to inject template button:', error);
  }
}

// Initialize checkbox tracker for view context
async function initializeCheckboxTracker() {
  console.log('📝 Initializing checkbox tracker...');
  // This will be implemented in Phase 6
}

// Open template selector modal
function openTemplateSelector() {
  console.log('🔓 Opening template selector...');
  
  // Check if modal already exists
  if (document.getElementById(CONFIG.MODAL_ID)) {
    document.getElementById(CONFIG.MODAL_ID).style.display = 'flex';
    return;
  }
  
  // Create modal (basic version for now)
  const modal = document.createElement('div');
  modal.id = CONFIG.MODAL_ID;
  modal.className = 'jtm-modal';
  modal.innerHTML = `
    <div class="jtm-modal-content">
      <div class="jtm-modal-header">
        <h2>Select Template</h2>
        <button class="jtm-close-btn">&times;</button>
      </div>
      <div class="jtm-modal-body">
        <p>Template selector will be implemented in Phase 4</p>
        <div class="template-placeholder">
          <h3>Sample Template:</h3>
          <pre>## Bug Report
- [ ] Steps to reproduce documented
- [ ] Expected behavior described
- [ ] Actual behavior described
- [ ] Screenshots attached
- [ ] Environment details provided</pre>
        </div>
      </div>
      <div class="jtm-modal-footer">
        <button class="jtm-btn-cancel">Cancel</button>
        <button class="jtm-btn-apply">Apply Template</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // Add event handlers
  modal.querySelector('.jtm-close-btn').addEventListener('click', closeTemplateSelector);
  modal.querySelector('.jtm-btn-cancel').addEventListener('click', closeTemplateSelector);
  modal.querySelector('.jtm-btn-apply').addEventListener('click', () => {
    applyBasicTemplate();
    closeTemplateSelector();
  });
  
  // Show modal
  modal.style.display = 'flex';
}

// Close template selector
function closeTemplateSelector() {
  const modal = document.getElementById(CONFIG.MODAL_ID);
  if (modal) {
    modal.style.display = 'none';
  }
}

// Apply basic template (temporary implementation)
function applyBasicTemplate() {
  const template = `## Bug Report

### Description
[Describe the bug here]

### Steps to Reproduce
- [ ] Step 1
- [ ] Step 2
- [ ] Step 3

### Expected Behavior
- [ ] What should happen

### Actual Behavior  
- [ ] What actually happens

### Environment
- [ ] Browser: 
- [ ] OS: 
- [ ] JIRA Version: 

### Additional Context
- [ ] Screenshots attached
- [ ] Console errors documented`;

  // Find description field
  const selectors = [
    '[name="description"]',
    '[data-testid="issue.fields.description"]',
    '#description-wiki-edit',
    '#description'
  ];
  
  for (const selector of selectors) {
    const field = document.querySelector(selector);
    if (field) {
      field.value = template;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      console.log('✅ Template applied successfully');
      return;
    }
  }
  
  console.warn('⚠️ Could not find description field');
}

// Monitor for URL changes (JIRA is a single-page application)
let lastUrl = location.href;
const urlObserver = new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    console.log('📍 URL changed:', url);
    isInitialized = false;
    
    // Remove existing button if present
    const existingBtn = document.getElementById(CONFIG.TEMPLATE_BTN_ID);
    if (existingBtn) {
      existingBtn.remove();
    }
    
    // Reinitialize for new context
    setTimeout(initializeExtension, 500);
  }
});

// Start observing URL changes
urlObserver.observe(document, { subtree: true, childList: true });

// Initialize on page load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeExtension);
} else {
  // Page already loaded
  setTimeout(initializeExtension, 500);
}

// Also check periodically for dynamic content
setInterval(() => {
  if (!isInitialized) {
    initializeExtension();
  }
}, 2000);

console.log('📦 JIRA Template Extension content script loaded');