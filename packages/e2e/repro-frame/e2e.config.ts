import { web } from '@e2e-dev/web';
export default { targets: [{ name: 'web', engine: web(), app: { url: process.env.APP_URL! } }] };
