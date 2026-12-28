import React from 'react';
import ReactDOM from 'react-dom/client';
import { FirebaseProvider } from '../../src/contexts/FirebaseContext';
import UnifiedApp from './UnifiedApp';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FirebaseProvider>
      <UnifiedApp />
    </FirebaseProvider>
  </React.StrictMode>
);
