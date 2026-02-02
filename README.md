# JIRA Template Manager - User Manual

## 📋 Overview

JIRA Template Manager is a Chrome extension that helps you quickly insert predefined templates with checkboxes, text, and headings into JIRA issue descriptions. Save time by creating reusable templates for common tasks like bug reports, feature requests, testing checklists, and more.

## 🚀 Installation

### From Source (Developer Mode)
1. Download or clone this extension folder to your computer
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in the top right corner)
4. Click **Load unpacked**
5. Select the extension folder containing `manifest.json`
6. The extension icon should appear in your Chrome toolbar

## 🎯 Quick Start

### Using Templates in JIRA
1. Navigate to any JIRA issue (create or edit)
2. Look for the purple **📋 Templates** button in the bottom-right corner
3. Click the button to see your available templates
4. Select a template to insert it into the description field
5. The template will be inserted with working checkboxes and proper formatting

### Alternative Methods
- **Keyboard Shortcut**: Press `Ctrl+Shift+T` (Windows/Linux) or `Cmd+Shift+T` (Mac) to open the template selector
- **Extension Popup**: Click the extension icon in Chrome toolbar, then select a template

## 📝 Creating and Managing Templates

### Access Template Manager
1. Click the extension icon in Chrome toolbar
2. Click **⚙️ Manage** button
3. The Template Manager page will open in a new tab

### Create a New Template
1. In Template Manager, click **➕ Create Template**
2. Fill in the template details:
   - **Name**: Give your template a descriptive name
   - **Category**: Select or create a category
   - **Summary Prefix** (Optional): Text to auto-fill in JIRA's summary field
   - **Content**: The template content (see syntax guide below)
3. Click **Save Template**

### Edit Existing Templates
1. Find the template in Template Manager
2. Click **✏️ Edit** button
3. Modify the template
4. Click **Save Template**

### Delete Templates
1. Find the template in Template Manager
2. Click **🗑️ Delete** button
3. Confirm deletion

## 📖 Template Syntax Guide

### Checkboxes
Any line containing `[]` or `[ ]` becomes a checkbox:
```
[] Task to complete
[ ] Another task
- [] Task with dash (dash will be removed)
```

### Regular Text
Lines without checkbox markers appear as normal text:
```
This is a regular paragraph.
Description of the project.
Important notes here.
```

### Headings
Use numbered syntax or markdown syntax for different heading levels:

**Numbered Syntax:**
```
#1# Main Title (Largest - H1)
#2# Section Title (H2)
#3# Subsection (H3)
#4# Sub-subsection (H4)
#5# Minor Heading (H5)
#6# Smallest Heading (H6)
```

**Markdown Syntax:**
```
# Main Title (H1)
## Section Title (H2)
### Subsection (H3)
#### Sub-subsection (H4)
```

### Empty Lines
Single empty lines create visual spacing between sections:
```
First paragraph

Second paragraph (single space between)
```

## 📚 Template Examples

### Bug Report Template
```
#1# Bug Report

#2# Bug Description
Brief description of the issue encountered

#2# Steps to Reproduce
[] Open the application
[] Navigate to the specific page
[] Perform the action that causes the bug
[] Observe the incorrect behavior

#2# Expected Behavior
What should happen when performing these steps

#2# Actual Behavior
What actually happens (the bug)

#2# Environment
[] Browser: Chrome/Firefox/Safari
[] OS: Windows/Mac/Linux
[] Version:
[] User Role:

#2# Additional Information
[] Screenshots attached
[] Console errors documented
[] Related tickets linked
```

### Feature Request Template
```
#1# Feature Request

#2# Feature Overview
Description of the requested feature

#2# User Story
As a [type of user]
I want [goal]
So that [benefit]

#2# Acceptance Criteria
[] Criterion 1
[] Criterion 2
[] Criterion 3

#2# Technical Requirements
[] Backend changes needed
[] Frontend implementation
[] Database updates required

#2# Testing Requirements
[] Unit tests written
[] Integration tests passed
[] User acceptance testing completed
```

### Sprint Planning Template
```
#1# Sprint Planning

#2# Sprint Goals
Main objectives for this sprint

#2# Development Tasks
#3# Frontend
[] Implement user dashboard
[] Add responsive design
[] Create new components

#3# Backend
[] Set up API endpoints
[] Optimize database queries
[] Implement caching

#2# Testing Tasks
[] Write unit tests
[] Perform integration testing
[] Conduct code review

#2# Deployment
[] Prepare staging environment
[] Deploy to production
[] Monitor performance
```

## 🎨 Category Management

### Managing Categories
1. In Template Manager, click **⚙️ Categories** button
2. In the Categories modal you can:
   - **Add**: Enter a new category name and click Add
   - **Edit**: Click on any category name to edit it inline
   - **Delete**: Click the 🗑️ icon (except for "General" which is protected)

### Important Notes
- The "General" category cannot be deleted or renamed
- When deleting a category, all templates in it move to "General"
- Categories help organize templates and filter them quickly

## ⚙️ Advanced Features

### Import/Export Templates
**Export:**
1. Click **📥 Export** in Template Manager
2. Templates will download as a JSON file
3. Use this for backup or sharing

**Import:**
1. Click **📤 Import** in Template Manager
2. Select a previously exported JSON file
3. Templates will be added to your collection

### Template Usage Tracking
- Each template tracks how many times it's been used
- View usage count in Template Manager
- Helps identify most useful templates

### Search and Filter
- Use the search box to find templates by name or content
- Filter by category using the category buttons
- Quickly locate the template you need

## 🔧 Troubleshooting

### Templates Button Not Appearing
1. Refresh the JIRA page (Ctrl+F5)
2. Check if you're on a JIRA issue page (create/edit)
3. Reload the extension in `chrome://extensions/`

### Template Not Inserting Correctly
1. Make sure you're in the description field
2. Try clicking directly in the description area first
3. Check browser console for errors (F12)

### Chrome Storage Error
1. The extension needs Chrome storage API access
2. If you see "chrome.storage undefined":
   - Reload the JIRA page
   - Reinstall the extension
   - Check Chrome permissions

### Checkboxes Not Working
1. JIRA's editor must be in the correct mode
2. Try switching between Visual/Text mode in JIRA
3. Some JIRA versions may have different checkbox implementations

## 🌟 Tips and Best Practices

1. **Organize with Categories**: Create categories that match your workflow (Development, Testing, Support, etc.)

2. **Use Heading Levels**: Structure templates with clear hierarchy using different heading levels

3. **Mix Content Types**: Combine checkboxes for tasks with text for descriptions

4. **Summary Prefixes**: Set standard prefixes like [BUG], [FEATURE], [TASK] for consistent issue naming

5. **Template Naming**: Use clear, descriptive names that indicate the template's purpose

6. **Regular Updates**: Periodically review and update templates based on team feedback

7. **Share Templates**: Export and share useful templates with your team

## 📄 License

This extension is provided as-is for use with Atlassian JIRA.

## 🐛 Support

If you encounter issues:
1. Check the Troubleshooting section above
2. Look for errors in Chrome DevTools Console (F12)
3. Try disabling other extensions that might conflict
4. Reload both the extension and JIRA page

## 🔄 Version History

- **v1.0.0**: Initial release with basic template functionality
- **v1.1.0**: Added category management
- **v1.2.0**: Added mixed content support (text + checkboxes)
- **v1.3.0**: Added heading levels support (#1# - #6#)
- **v1.4.0**: Fixed Chrome storage issues and button visibility

---

Made with ❤️ for JIRA users who love efficiency!#   j i r a - c u s t o m - t e m p l a t e  
 