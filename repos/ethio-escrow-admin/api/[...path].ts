import { createExpressApp } from '../src/server/app.ts';

const app = createExpressApp({ adminOnly: true });

export default app;
