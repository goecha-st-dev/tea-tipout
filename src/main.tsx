import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { NotificationHost } from '@/components/ui/sonner';

import './index.css';
import './styles/app.css';
import './styles/mobile.css';
import './styles/service-overview.css';
import './styles/desert-glass.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /><NotificationHost /></React.StrictMode>);
