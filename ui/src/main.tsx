import { view } from '@forge/bridge';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import './styles.css';

declare global {
  interface Window {
    readonly parentIFrame?: { readonly size: () => void };
  }
}

const root = document.getElementById('root');

void view.theme.enable();

if (root !== null) {
  // Forge's resizer re-measures on DOM changes only, so a late font swap or a wrapping line
  // would leave the frame at a stale height
  new ResizeObserver(() => {
    window.parentIFrame?.size();
  }).observe(root);


  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
