// Background service worker for JIRA Template Manager
console.log('Background service worker started');

// Handle extension installation
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed:', details);
  
  // Set default templates on first install (including your custom ones)
  if (details.reason === 'install') {
    const defaultTemplates = [
      {
        id: 'error-diagnose',
        name: 'Error Diagnose of an error',
        category: 'Testing',
        summary: 'Opravit mereni',
        content: `Include a brief description of the error

## Development Phase
- [ ] Product manager / team contacted (include name or channel)
- [ ] Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)
- [ ] Developers let us know about finished development

## Implementation & Testing
- [ ] GTM check of implementation
- [ ] Returned to Developers for update (if needed)
- [ ] Confirmed implementation to developers
- [ ] Error solved`,
        createdAt: new Date().toISOString()
      },
      {
        id: 'new-measurement',
        name: 'New Measurement Request',
        category: 'Development',
        summary: 'Nove mereni',
        content: `## Project Management & Planning
- [ ] Obtained information from product manager
- [ ] Clarified the deadline
- [ ] Created Datalayer.push specification (include link to CODA)

## Development Phase
- [ ] Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)
- [ ] Developers let us know about finished development

## Implementation & Testing
- [ ] GTM Implementation created
- [ ] GTM check of implementation
- [ ] Returned to Developers for update (if needed)
- [ ] Confirmed implementation to developers

## Release
- [ ] GTM Measurement Released to production`,
        createdAt: new Date().toISOString()
      },
      {
        id: 'update-template',
        name: 'Update Template',
        category: 'Development',
        summary: 'Zmena v mereni',
        content: `## Project Management & Planning
- [ ] Obtained information from product manager (team leader)
- [ ] Clarified the deadline
- [ ] Created Datalayer.push specification (include link to CODA specification)

## Development Phase
- [ ] Forwarded to Development (PASTE DEVELOPMENT Jira TASK here)
- [ ] Developers let us know about finished development

## Implementation & Testing
- [ ] GTM Implementation created
- [ ] GTM check of implementation
- [ ] Returned to Developers for update (if needed), describe the error
- [ ] Confirmed implementation to developers

## Release
- [ ] GTM Measurement Released to production`,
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
  console.log('Tab updated:', tabId, changeInfo, tab.url);
  
  if (changeInfo.status === 'complete' && tab.url) {
    // More flexible JIRA URL detection
    const jiraPatterns = [
      'atlassian.net',
      'jira.com',
      'jira.',
      '/jira/',
      ':8080',  // Common JIRA Server port
      ':8443',  // Common JIRA Server HTTPS port
    ];
    
    const isJiraUrl = jiraPatterns.some(pattern => tab.url.includes(pattern));
    
    if (isJiraUrl) {
      console.log('JIRA URL detected:', tab.url);
      
      // Send a message to check if content script is loaded
      chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
          // Content script not loaded, inject it
          console.log('Content script not responding, injecting into tab:', tabId);
          console.log('Error was:', chrome.runtime.lastError.message);
          
          // Check if scripting API is available
          if (chrome.scripting && chrome.scripting.executeScript) {
            chrome.scripting.executeScript({
              target: { tabId: tabId },
              files: ['content.js']
            }).then(() => {
              console.log('Content script injected successfully');
            }).catch(err => {
              console.error('Failed to inject content script:', err);
            });
            
            chrome.scripting.insertCSS({
              target: { tabId: tabId },
              files: ['styles.css']
            }).then(() => {
              console.log('Styles injected successfully');
            }).catch(err => {
              console.error('Failed to inject styles:', err);
            });
          } else {
            console.error('chrome.scripting API not available. Please check manifest permissions.');
            // Fallback to older API if available (for older Chrome versions)
            if (chrome.tabs.executeScript) {
              chrome.tabs.executeScript(tabId, { file: 'content.js' }, () => {
                if (chrome.runtime.lastError) {
                  console.error('Fallback injection failed:', chrome.runtime.lastError);
                } else {
                  console.log('Content script injected via fallback method');
                }
              });
              chrome.tabs.insertCSS(tabId, { file: 'styles.css' });
            }
          }
        } else {
          console.log('Content script already loaded in tab:', tabId);
        }
      });
    } else {
      console.log('Not a JIRA URL, skipping:', tab.url);
    }
  }
});

// Add manual injection command for debugging
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'forceInject') {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        // Check if scripting API is available
        if (chrome.scripting && chrome.scripting.executeScript) {
          chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['content.js']
          }).then(() => {
            console.log('Force injected content script');
            sendResponse({success: true});
          }).catch(err => {
            console.error('Force injection failed:', err);
            sendResponse({success: false, error: err.message});
          });
        } else {
          console.error('chrome.scripting API not available');
          sendResponse({success: false, error: 'Scripting API not available'});
        }
      }
    });
    return true;
  }
});/*// Background service worker for JIRA Template Manager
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


chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Message received:', request);
  
    switch (request.action) {
      // ... existing cases ...
  
      case 'injectMarkdown':
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]?.id) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'injectMarkdown',
              markdown: request.markdown
            }, (response) => {
              sendResponse(response);
            });
          }
        });
        return true;
  
      // keep your other cases like getTemplates, saveTemplate, etc.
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
     // console.warn('Unknown action:', request.action);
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
  console.log('Tab updated:', tabId, changeInfo, tab.url);
  
  if (changeInfo.status === 'complete' && tab.url) {
    // More flexible JIRA URL detection
    const jiraPatterns = [
      'atlassian.net',
      'jira.com',
      'jira.',
      '/jira/',
      ':8080',  // Common JIRA Server port
      ':8443',  // Common JIRA Server HTTPS port
    ];
    
    const isJiraUrl = jiraPatterns.some(pattern => tab.url.includes(pattern));
    
    if (isJiraUrl) {
      console.log('JIRA URL detected:', tab.url);
      
      // Send a message to check if content script is loaded
      chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
          // Content script not loaded, inject it
          console.log('Content script not responding, injecting into tab:', tabId);
          console.log('Error was:', chrome.runtime.lastError.message);
          
          // Check if scripting API is available
          if (chrome.scripting && chrome.scripting.executeScript) {
            chrome.scripting.executeScript({
              target: { tabId: tabId },
              files: ['content.js']
            }).then(() => {
              console.log('Content script injected successfully');
            }).catch(err => {
              console.error('Failed to inject content script:', err);
            });
            
            chrome.scripting.insertCSS({
              target: { tabId: tabId },
              files: ['styles.css']
            }).then(() => {
              console.log('Styles injected successfully');
            }).catch(err => {
              console.error('Failed to inject styles:', err);
            });
          } else {
            console.error('chrome.scripting API not available. Please check manifest permissions.');
            // Fallback to older API if available (for older Chrome versions)
            if (chrome.tabs.executeScript) {
              chrome.tabs.executeScript(tabId, { file: 'content.js' }, () => {
                if (chrome.runtime.lastError) {
                  console.error('Fallback injection failed:', chrome.runtime.lastError);
                } else {
                  console.log('Content script injected via fallback method');
                }
              });
              chrome.tabs.insertCSS(tabId, { file: 'styles.css' });
            }
          }
        } else {
          console.log('Content script already loaded in tab:', tabId);
        }
      });
    } else {
      console.log('Not a JIRA URL, skipping:', tab.url);
    }
  }
});

// Add manual injection command for debugging
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'forceInject') {
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        // Check if scripting API is available
        if (chrome.scripting && chrome.scripting.executeScript) {
          chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['content.js']
          }).then(() => {
            console.log('Force injected content script');
            sendResponse({success: true});
          }).catch(err => {
            console.error('Force injection failed:', err);
            sendResponse({success: false, error: err.message});
          });
        } else {
          console.error('chrome.scripting API not available');
          sendResponse({success: false, error: 'Scripting API not available'});
        }
      }
    });
    return true;
  }
});*/