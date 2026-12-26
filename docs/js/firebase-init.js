import * as F from './vendor/firebase.js';
import { firebaseConfig } from './config.js';
import { criarApi } from './api.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const emulador = local && (new URLSearchParams(location.search).has('emulador') || sessionStorage.getItem('emulador') === '1');
if (emulador) sessionStorage.setItem('emulador', '1');
const cfg = emulador ? { apiKey: 'demo', authDomain: 'demo-ciptea.firebaseapp.com', projectId: 'demo-ciptea', appId: 'demo' } : firebaseConfig;

export const configurado = emulador || !String(cfg.projectId).includes('PREENCHER');
export const app = F.initializeApp(cfg);
export const auth = F.getAuth(app);
// No emulador local usa long polling, que funciona em qualquer navegador de teste.
export const db = emulador ? F.initializeFirestore(app, { experimentalForceLongPolling: true }) : F.getFirestore(app);
if (emulador) {
  F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
export const api = criarApi(F, db, auth);
export { F };
