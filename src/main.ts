import './styles.css';
import { mountApp } from './ui/dom';
import { AppController } from './ui/controller';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('No se encontró el nodo #app');
}

const refs = mountApp(app);
new AppController(refs);
