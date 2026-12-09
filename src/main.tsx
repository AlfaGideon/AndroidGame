import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ModelStudio from './model-studio/ModelStudio';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {import.meta.env.VITE_APP_MODE === 'models' ? <ModelStudio /> : <App />}
  </React.StrictMode>
);
