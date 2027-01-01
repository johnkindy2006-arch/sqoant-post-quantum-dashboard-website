import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/schibsted-grotesk/wght.css';
import '@fontsource-variable/martian-mono/standard.css';
import './styles/main.css';
import { App } from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><BrowserRouter useTransitions={false}><App /></BrowserRouter></ErrorBoundary>
  </StrictMode>,
);
