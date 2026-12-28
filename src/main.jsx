import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { MagneticCursor } from './components/ui/magnetic-cursor.jsx';
import '../styles.css';
createRoot(document.getElementById('root')).render(<MagneticCursor magneticFactor={0.55} blendMode="difference" cursorSize={38}><App /></MagneticCursor>);
