import { createServer } from './server.js';

const server = createServer();
const host = process.env.API_HOST ?? '127.0.0.1';
const port = Number(process.env.API_PORT ?? '4000');

await server.listen({ host, port });
