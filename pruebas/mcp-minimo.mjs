// MCP mínimo por HTTP (Streamable HTTP, respuestas JSON) con token. Solo para la fase 0.
import http from 'node:http';

export const TOKEN = 'prueba-fase0';

const herramientas = [
  {
    name: 'organizador_proyectos',
    description: 'Lista los proyectos con sus alias.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'organizador_apuntar',
    description: 'Apunta una tarea, un evento, una nota o una idea. Una llamada por apunte.',
    inputSchema: {
      type: 'object',
      properties: {
        tipo: { type: 'string', enum: ['tarea', 'evento', 'nota', 'idea'] },
        proyecto: { type: 'string', description: 'Nombre del proyecto, si lo hay' },
        texto: { type: 'string' },
        fecha: { type: 'string', description: 'Fecha ISO, si la hay' },
      },
      required: ['tipo', 'texto'],
    },
  },
];

const proyectos = [
  { nombre: 'pidefacil', alias: ['pf', 'pide facil'] },
  { nombre: 'organizador', alias: ['org'] },
];

export function arrancarMcp({ puerto = 4790, alApuntar = () => {} } = {}) {
  const servidor = http.createServer(async (req, res) => {
    if (req.url !== '/mcp') { res.writeHead(404).end(); return; }
    if (req.headers.authorization !== `Bearer ${TOKEN}`) {
      res.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"token"}');
      return;
    }
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    let cuerpo = '';
    for await (const trozo of req) cuerpo += trozo;
    const msg = JSON.parse(cuerpo);
    if (msg.id === undefined) { res.writeHead(202).end(); return; } // notificación
    const responder = (result) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }));
    };
    switch (msg.method) {
      case 'initialize':
        return responder({
          protocolVersion: msg.params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'organizador', version: '0.0.1' },
        });
      case 'tools/list':
        return responder({ tools: herramientas });
      case 'tools/call': {
        const { name, arguments: args } = msg.params;
        if (name === 'organizador_proyectos') {
          return responder({ content: [{ type: 'text', text: JSON.stringify(proyectos) }] });
        }
        if (name === 'organizador_apuntar') {
          alApuntar(args);
          return responder({ content: [{ type: 'text', text: 'Propuesta registrada.' }] });
        }
        return responder({ isError: true, content: [{ type: 'text', text: 'Herramienta desconocida' }] });
      }
      case 'ping':
        return responder({});
      default:
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Método desconocido' } }));
    }
  });
  return new Promise((ok) => servidor.listen(puerto, '127.0.0.1', () => ok(servidor)));
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  await arrancarMcp({ alApuntar: (a) => console.log('APUNTAR', JSON.stringify(a)) });
  console.log('MCP en http://127.0.0.1:4790/mcp');
}
