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
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        usageCount: 0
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
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        usageCount: 0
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
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        usageCount: 0
      }
    ];

    // Save default templates to local storage (consistent with manage.js)
    chrome.storage.local.set({ jiraTemplates: defaultTemplates }, () => {
      console.log('Default templates saved to local storage');
    });
  }
});

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request);

  switch (request.action) {
    case 'getTemplates':
      chrome.storage.local.get(['jiraTemplates'], (result) => {
        sendResponse({ templates: result.jiraTemplates || [] });
      });
      return true; // Will respond asynchronously

    case 'saveTemplate':
      chrome.storage.local.get(['jiraTemplates'], (result) => {
        const templates = result.jiraTemplates || [];
        const newTemplate = {
          ...request.template,
          id: request.template.id || Date.now().toString(),
          createdAt: request.template.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        // Update or add template
        const index = templates.findIndex(t => t.id === newTemplate.id);
        if (index > -1) {
          templates[index] = newTemplate;
        } else {
          templates.push(newTemplate);
        }

        chrome.storage.local.set({ jiraTemplates: templates }, () => {
          sendResponse({ success: true, template: newTemplate });
        });
      });
      return true; // Will respond asynchronously

    case 'deleteTemplate':
      chrome.storage.local.get(['jiraTemplates'], (result) => {
        const templates = result.jiraTemplates || [];
        const filtered = templates.filter(t => t.id !== request.templateId);

        chrome.storage.local.set({ jiraTemplates: filtered }, () => {
          sendResponse({ success: true });
        });
      });
      return true; // Will respond asynchronously

    case 'ping':
      // Response to check if content script is loaded
      sendResponse({ status: 'pong' });
      return true;

    case 'forceInject':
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

    default:
      console.warn('Unknown action:', request.action);
  }
});

// Monitor storage changes (for debugging)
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

            // Also inject CSS if available
            if (chrome.scripting.insertCSS) {
              chrome.scripting.insertCSS({
                target: { tabId: tabId },
                files: ['styles.css']
              }).catch(err => {
                console.log('No styles.css found or failed to inject:', err);
              });
            }
          }
        } else {
          console.log('Content script already loaded in tab:', tabId);
        }
      });
    }
  }
});