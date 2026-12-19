import { createSatiExpressApp } from '../backend/geminiProxyServer.js';

const app = createSatiExpressApp({ serveStatic: false });

export default app;
