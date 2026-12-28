import '@fontsource/patrick-hand/400.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { api } from './data/api.ts';
import { PlannerStore } from './data/plannerStore.ts';

const store = new PlannerStore(api, sessionStorage);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
