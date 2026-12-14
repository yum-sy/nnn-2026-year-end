import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/noto-sans-kr/900.css';
import './styles/global.css';
import { createRoot } from 'react-dom/client';
import App from './App';
import { RotateGate } from './components/RotateGate';
import { installGuards } from './lib/guard';
import { installViewport } from './lib/viewport';

installGuards();
installViewport();

createRoot(document.getElementById('root')!).render(<><App /><RotateGate /></>);
