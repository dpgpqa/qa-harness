import readline from 'node:readline';

/**
 * Lightweight Read-Only MCP Server (JSON-RPC 2.0 over stdio).
 *
 * Exposes two strictly read-only observability tools for the Triage Agent:
 *   1. `get_recent_logs`   — Query recent synthetic backend/edge logs by level or service.
 *   2. `get_service_health` — Retrieve current SUT latency, error rate, and deploy SHA.
 *
 * Because it implements the MCP JSON-RPC protocol directly over stdio with zero
 * external server dependencies, it runs reliably in local dev and CI sandboxes.
 */

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface LogEntry {
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  service: string;
  requestId: string;
  message: string;
  httpStatus?: number;
}

const SAMPLE_LOGS: LogEntry[] = [
  {
    timestamp: new Date(Date.now() - 120_000).toISOString(),
    level: 'INFO',
    service: 'checkout-api',
    requestId: 'req_98a1f2',
    message: 'POST /api/v1/orders completed in 142ms',
    httpStatus: 201,
  },
  {
    timestamp: new Date(Date.now() - 90_000).toISOString(),
    level: 'WARN',
    service: 'edge-gateway',
    requestId: 'req_98a1f9',
    message: 'Upstream inventory latency elevated (1180ms)',
    httpStatus: 200,
  },
  {
    timestamp: new Date(Date.now() - 45_000).toISOString(),
    level: 'INFO',
    service: 'auth-service',
    requestId: 'req_98a204',
    message: 'User locked_out_user rejected per account lockout policy',
    httpStatus: 403,
  },
];

const TOOLS = [
  {
    name: 'get_recent_logs',
    description:
      'Read-only query of recent SUT application and gateway logs for CI failure triage.',
    inputSchema: {
      type: 'object',
      properties: {
        level: {
          type: 'string',
          enum: ['INFO', 'WARN', 'ERROR'],
          description: 'Optional severity filter.',
        },
        service: {
          type: 'string',
          description: 'Optional service name filter (e.g. checkout-api, auth-service).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_service_health',
    description:
      'Read-only snapshot of SUT availability, p95 latency, and active deployment metadata.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
];

function send(payload: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...payload })}\n`);
}

function handleRequest(req: JsonRpcRequest): void {
  if (req.id === undefined || req.id === null) {
    // JSON-RPC notifications (e.g. notifications/initialized) require no response
    return;
  }

  switch (req.method) {
    case 'initialize': {
      send({
        id: req.id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: {
            name: 'senior-qa-harness-logs-readonly',
            version: '1.0.0',
          },
        },
      });
      return;
    }

    case 'tools/list': {
      send({ id: req.id, result: { tools: TOOLS } });
      return;
    }

    case 'tools/call': {
      const name = String(req.params?.name ?? '');
      const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

      if (name === 'get_recent_logs') {
        const level = typeof args.level === 'string' ? args.level.toUpperCase() : undefined;
        const service = typeof args.service === 'string' ? args.service.toLowerCase() : undefined;

        const filtered = SAMPLE_LOGS.filter((entry) => {
          if (level && entry.level !== level) return false;
          if (service && !entry.service.toLowerCase().includes(service)) return false;
          return true;
        });

        send({
          id: req.id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(filtered, null, 2) }],
          },
        });
        return;
      }

      if (name === 'get_service_health') {
        const health = {
          status: 'HEALTHY',
          environment: process.env.BASE_URL ?? 'https://www.saucedemo.com',
          p95LatencyMs: 185,
          errorRate5xx: 0.0,
          checkedAt: new Date().toISOString(),
          readOnly: true,
        };
        send({
          id: req.id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(health, null, 2) }],
          },
        });
        return;
      }

      send({
        id: req.id,
        error: { code: -32601, message: `Unknown read-only tool: ${name}` },
      });
      return;
    }

    default: {
      send({
        id: req.id,
        error: { code: -32601, message: `Method not supported: ${req.method}` },
      });
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const request = JSON.parse(trimmed) as JsonRpcRequest;
    handleRequest(request);
  } catch {
    send({
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON-RPC payload' },
    });
  }
});
