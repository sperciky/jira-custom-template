// Background service worker for JIRA Template Manager
console.log('Background service worker started');

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed:', details);
  
  // Set default templates on first install
  if (details.reason === 'install') {
    const defaultTemplates = [
      {
        id: 'bug-report',
        name: 'Bug Report',
        category: 'Development',
        content: `## Bug Description
Brief description of the bug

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
- [ ] Version: 

### Additional Information
- [ ] Screenshots attached
- [ ] Console errors documented
- [ ] Related tickets linked`,
        createdAt: new Date().toISOString()
      },
      {
        id: 'feature-request',
        name: 'Feature Request',
        category: 'Product',
        content: `## Feature Description
Brief description of the requested feature

### User Story
As a [type of user]
I want [goal]
So that [benefit]

### Acceptance Criteria
- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

### Technical Requirements
- [ ] Requirement 1
- [ ] Requirement 2

### Mockups/Examples
- [ ] Mockups attached
- [ ] Similar features researched`,
        createdAt: new Date().toISOString()
      },
      {
        id: 'release-checklist',
        name: 'Release Checklist',
        category: 'DevOps',
        content: `## Release Version: X.X.X

### Pre-Release Checklist
- [ ] Code reviewed and approved
- [ ] All tests passing
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version numbers bumped

### Deployment Steps
- [ ] Merge to main branch
- [ ] Tag release in Git
- [ ] Deploy to staging
- [ ] Run smoke tests on staging
- [ ] Deploy to production

### Post-Release Checklist
- [ ] Verify production deployment
- [ ] Monitor error rates
- [ ] Send release notes
- [ ] Update status page
- [ ] Archive release artifacts`,
        createdAt: new Date().toISOString()
      }
    ];
    
    // Save default templates
    chrome.storage.sync.set({ templates: defaultTemplates }, () => {
      console.log('Default templates saved');
    });
  }
  
  // Open welcome page on install
  if (details.reason === 'install') {
    chrome.tabs.create({
      url: 'https://github.com/your-repo/jira-template-manager#readme'
    });
  }
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request);
  
  switch (request.action) {
    case 'getTemplates':
      chrome.storage.sync.get(['templates'], (result) => {
        sendResponse({ templates: result.templates || [] });
      });
      return true; // Will respond asynchronously
      
    case 'saveTemplate':
      chrome.storage.sync.get(['templates'], (result) => {
        const templates = result.templates || [];
        const newTemplate = {
          ...request.template,
          id: request.template.id || Date.now().toString(),
          createdAt: new Date().toISOString()
        };
        
        // Update or add template
        const index = templates.findIndex(t => t.id === newTemplate.id);
        if (index > -1) {
          templates[index] = newTemplate;
        } else {
          templates.push(newTemplate);
        }
        
        chrome.storage.sync.set({ templates }, () => {
          sendResponse({ success: true, template: newTemplate });
        });
      });
      return true; // Will respond asynchronously
      
    case 'deleteTemplate':
      chrome.storage.sync.get(['templates'], (result) => {
        const templates = result.templates || [];
        const filtered = templates.filter(t => t.id !== request.templateId);
        
        chrome.storage.sync.set({ templates: filtered }, () => {
          sendResponse({ success: true });
        });
      });
      return true; // Will respond asynchronously
      
    case 'openOptions':
      chrome.runtime.openOptionsPage();
      break;
      
    default:
      console.warn('Unknown action:', request.action);
  }
});

// Monitor storage changes
chrome.storage.onChanged.addListener((changes, namespace) => {
  for (let [key, { oldValue, newValue }] of Object.entries(changes)) {
    console.log(
      `Storage key "${key}" in namespace "${namespace}" changed.`,
      `Old value:`, oldValue,
      `New value:`, newValue
    );
  }
});

// Handle tab updates to reinject content script if needed
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    // Check if it's a JIRA URL
    if (tab.url.includes('atlassian.net') || tab.url.includes('jira.com')) {
      // Send a message to check if content script is loaded
      chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
          // Content script not loaded, inject it
          console.log('Injecting content script into tab:', tabId);
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content.js']
          });
          chrome.scripting.insertCSS({
            target: { tabId: tabId },
            files: ['styles.css']
          });
        }
      });
    }
  }
});