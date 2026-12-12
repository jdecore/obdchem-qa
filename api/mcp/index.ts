/**
 * MotorQA — Isolated Streamable HTTP MCP Endpoint (/api/mcp)
 * Exposes OBD-II combustion chemistry & DTC validation tools over JSON-RPC 2.0.
 */

const MCP_TOOLS = [
  {
    name: 'validar_trama_obd',
    description:
      'Valida una trama de telemetría OBD-II (Lambda, voltaje O2 pre/post, STFT) y detecta códigos DTC (P0420, P0171, ERR-PHY).',
    inputSchema: {
      type: 'object',
      properties: {
        lambda: { type: 'number', description: 'Relación aire-combustible Lambda (normal ~0.97-1.03).' },
        o2_post_v: { type: 'number', description: 'Voltaje sensor O2 post-catalizador en Voltios (0.0-1.2V).' },
        stft_pct: { type: 'number', description: 'Short-Term Fuel Trim (%).' },
      },
      required: ['lambda', 'o2_post_v'],
    },
  },
];

export default async function handler(
  req: { method?: string; body?: unknown },
  res: {
    setHeader: (k: string, v: string) => void;
    status: (code: number) => { json: (body: unknown) => void; end: () => void };
  }
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST JSON-RPC 2.0.' });

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
    id?: string | number;
    method?: string;
    params?: { name?: string; arguments?: Record<string, unknown> };
  };
  const id = body.id ?? 1;
  const method = body.method ?? '';

  if (method === 'initialize') {
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        serverInfo: { name: 'motorqa-mcp', version: '1.0.0' },
        capabilities: { tools: {} },
      },
    });
  }

  if (method === 'tools/list') {
    return res.status(200).json({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
  }

  if (method === 'tools/call' && body.params?.name === 'validar_trama_obd') {
    const a = body.params.arguments ?? {};
    const lam = Number(a.lambda ?? 1.0);
    const o2 = Number(a.o2_post_v ?? 0.45);
    const dtcs: string[] = [];
    if (o2 < 0 || o2 > 1.2) dtcs.push('ERR-PHY');
    if (lam > 1.08) dtcs.push('P0171');
    if (o2 > 0.75) dtcs.push('P0420');
    const out = { status: dtcs.length ? 'FAIL' : 'PASS', dtcs, lambda: lam, o2_post_v: o2 };
    return res.status(200).json({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(out) }] },
    });
  }

  return res.status(200).json({ jsonrpc: '2.0', id, error: { code: -32601, message: `Método no soportado: ${method}` } });
}
