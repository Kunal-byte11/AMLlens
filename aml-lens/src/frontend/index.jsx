import React from 'react';
import ForgeReconciler, { Spinner, useProductContext } from '@forge/react';
import { Panel } from './panel.jsx';
import { AuditPage } from './auditPage.jsx';
import { AdminPage } from './adminPage.jsx';

function App() {
  const context = useProductContext();
  if (!context) return <Spinner size="medium" />;
  const moduleKey = context.moduleKey || '';

  if (moduleKey.includes('project-page')) return <AuditPage />;
  if (moduleKey.includes('admin-page')) return <AdminPage />;
  return <Panel />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
