import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles/globals.css';

const root = document.getElementById('root')!;
if (root.hasChildNodes() && document.querySelector('link[rel=canonical]') && !location.search)
  hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
