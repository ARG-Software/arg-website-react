import { getClientIp } from '../../../shared/api/http.js';
import { createRequestLogContext } from '../../../shared/api/requestlogcontext.js';
import { ConsoleLogger } from '../../../shared/logger/console.logger.js';
import { runWithLogContext } from '../../../shared/logger/logcontext.js';
import { TlsProbeError } from '../../application/errors.js';
import { getTlsProbeContainer, type TlsProbeContainer } from '../di/tlsprobe.container.js';

// Public read-only data with no credentials, so any origin may read it: the ARG Architect
// extension calls it from chrome-extension:// and per-install moz-extension:// origins.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept',
};

// Matches the extension's report reuse window; a repeated audit of the same host costs no probe.
const CACHE_CONTROL = 'public, max-age=300';

// Also reports failures to build the container itself.
const logger = new ConsoleLogger();

export const config = {
  path: '/api/tls-probe',
  method: ['GET', 'OPTIONS'],
};

export function createTlsProbeApi(getContainer: () => TlsProbeContainer = getTlsProbeContainer) {
  return (request: Request) =>
    runWithLogContext(createRequestLogContext('tls-probe', request, new URL(request.url).pathname), () =>
      handleTlsProbeRequest(request, getContainer)
    );
}

async function handleTlsProbeRequest(request: Request, getContainer: () => TlsProbeContainer): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'GET') {
    return problem(new TlsProbeError(405, 'method_not_allowed', 'Method not allowed', 'Send a GET request.'));
  }

  try {
    const container = getContainer();
    await checkRateLimit(request, container);

    const domain = new URL(request.url).searchParams.get('domain') ?? '';
    const report = await container.checkTlsPostureUseCase.execute(domain);
    // The hostname is never logged: the privacy policy says the server does not store it.
    logger.info('TLS probe completed');

    return new Response(JSON.stringify(report), {
      status: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': CACHE_CONTROL },
    });
  } catch (error) {
    if (error instanceof TlsProbeError) return problem(error);
    logger.error('TLS probe request failed', { error });
    return problem(new TlsProbeError(500, 'tls_probe_error', 'TLS probe error', 'The probe failed unexpectedly.'));
  }
}

// A rate-limit store failure lets the request through rather than locking every audit out.
async function checkRateLimit(request: Request, container: TlsProbeContainer): Promise<void> {
  const result = await container.rateLimiter.check(getClientIp(request)).catch(error => {
    logger.error('TLS probe rate limit check failed open', { error });
    return { allowed: true, retryAfterSeconds: undefined };
  });
  if (result.allowed) return;

  const error = new TlsProbeError(429, 'rate_limit_exceeded', 'Rate limit exceeded', 'Too many TLS probes; try again later.');
  error.retryAfterSeconds = result.retryAfterSeconds;
  throw error;
}

// RFC 9457 problem details; the extension shows `title` beside the HTTP status.
function problem(error: TlsProbeError): Response {
  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    'Content-Type': 'application/problem+json',
    'Cache-Control': 'no-store',
  };
  if (error.retryAfterSeconds) headers['Retry-After'] = String(error.retryAfterSeconds);

  return new Response(
    JSON.stringify({ title: error.title, status: error.statusCode, code: error.code, detail: error.message }),
    { status: error.statusCode, headers }
  );
}
