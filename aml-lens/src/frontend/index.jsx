// Frontend entry point.
// Routes to the correct component based on the Forge module location.

import React from 'react';
import ReactDOM from 'react-dom';
import { view } from '@forge/bridge';
import { Panel } from './panel.jsx';
import { AuditPage } from './auditPage.jsx';
import { AdminPage } from './adminPage.jsx';

async function main() {
  const context = await view.getContext();
  const moduleKey = context?.extension?.type || '';

  let Component;
  if (moduleKey === 'jira:issuePanel') {
    Component = Panel;
  } else if (moduleKey === 'jira:projectPage') {
    Component = AuditPage;
  } else if (moduleKey === 'jira:adminPage') {
    Component = AdminPage;
  } else {
    // Fallback: show the panel.
    Component = Panel;
  }

  ReactDOM.render(
    React.createElement(Component),
    document.getElementById('root')
  );
}

main().catch((err) => {
  console.error('AML Lens frontend failed to start:', err);
});
