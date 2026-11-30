import React from 'react';
import ForgeReconciler, { useProductContext, Text } from '@forge/react';
import { Panel } from './panel.jsx';
import { AuditPage } from './auditPage.jsx';
import { AdminPage } from './adminPage.jsx';

function App() {
  const context = useProductContext();
  const moduleKey = context?.moduleKey || '';

  if (moduleKey.includes('project-page')) return <AuditPage />;
  if (moduleKey.includes('admin-page')) return <AdminPage />;
  return <Panel />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
