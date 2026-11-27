/*
 * File: src/main.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Application bootstrap mounting the React 18 root into #root with StrictMode.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
