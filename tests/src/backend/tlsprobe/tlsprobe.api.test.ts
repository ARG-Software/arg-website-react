import assert from 'node:assert/strict';
import test from 'node:test';

import { createTlsProbeApi } from '../../../../src/backend/tlsprobe/apps/api/api.js';
import { CheckTlsPostureUseCase } from '../../../../src/backend/tlsprobe/application/usecases/checktlsposture.usecase.js';

const POSTURE = {
  tlsVersion: 'TLSv1.3',
  keyExchangeGroup: 'X25519MLKEM768',
  minTlsVersion: 'TLSv1.2' as const,
  acceptsRsaKeyExchange: 'rejected' as const,
  chain: [
    {
      role: 'leaf' as const,
      subject: 'arg.software',
      validTo: '2027-01-01T00:00:00.000Z',
      crypto: { publicKeyLabel: 'ECDSA P-256', curve: 'P-256' },
    },
  ],
};

test('returns the probed posture in the shape the extension reads', async () => {
  const probed: string[] = [];
  const api = createTestApi({ probe: async hostname => (probed.push(hostname), POSTURE) });
  const response = await api(probeRequest('https://Arg.Software/audit?x=1'));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(probed, ['arg.software']);
  assert.equal(body.domain, 'arg.software');
  assert.equal(body.raw.keyExchangeGroup, 'X25519MLKEM768');
  assert.equal(body.raw.minTlsVersion, 'TLSv1.2');
  assert.equal(body.raw.acceptsRsaKeyExchange, 'rejected');
  assert.equal('chain' in body.raw, false);
  assert.deepEqual(body.chain, POSTURE.chain);
  assert.ok(!Number.isNaN(Date.parse(body.scannedAt)));
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
});

for (const domain of ['', 'localhost', '127.0.0.1', '[::1]', 'printer.local', 'not a host']) {
  test(`rejects ${JSON.stringify(domain)} before opening any connection`, async () => {
    let probed = false;
    const api = createTestApi({ probe: async () => ((probed = true), POSTURE) });
    const response = await api(probeRequest(domain));
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(probed, false);
    assert.equal(response.headers.get('content-type'), 'application/problem+json');
    assert.match(body.title, /domain/u);
  });
}

test('reports a failed handshake as a problem with its reason', async () => {
  const api = createTestApi({
    probe: async () => {
      throw new Error('Could not resolve DNS for missing.example.');
    },
  });
  const response = await api(probeRequest('missing.example'));
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.title, 'TLS probe failed');
  assert.equal(body.detail, 'Could not resolve DNS for missing.example.');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('rejects a client over its rate limit without probing', async () => {
  let probed = false;
  const api = createTestApi({
    probe: async () => ((probed = true), POSTURE),
    rateLimit: async () => ({ allowed: false, retryAfterSeconds: 42 }),
  });
  const response = await api(probeRequest('arg.software'));

  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '42');
  assert.equal(probed, false);
});

test('lets the request through when the rate-limit store fails', async () => {
  const api = createTestApi({
    rateLimit: async () => {
      throw new Error('database unavailable');
    },
  });

  assert.equal((await api(probeRequest('arg.software'))).status, 200);
});

test('answers preflight requests and refuses other methods', async () => {
  const api = createTestApi();
  const preflight = await api(new Request('https://arg.software/api/tls-probe', { method: 'OPTIONS' }));
  const post = await api(new Request('https://arg.software/api/tls-probe?domain=arg.software', { method: 'POST' }));

  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-methods'), 'GET, OPTIONS');
  assert.equal(post.status, 405);
});

interface ITestApiOptions {
  probe?: (hostname: string) => Promise<typeof POSTURE>;
  rateLimit?: () => Promise<{ allowed: boolean; retryAfterSeconds?: number }>;
}

function createTestApi(options: ITestApiOptions = {}) {
  const probe = options.probe ?? (async () => POSTURE);
  const container = {
    checkTlsPostureUseCase: new CheckTlsPostureUseCase({ probe }),
    rateLimiter: { check: options.rateLimit ?? (async () => ({ allowed: true })) },
  };
  return createTlsProbeApi(() => container);
}

function probeRequest(domain: string): Request {
  return new Request(`https://arg.software/api/tls-probe?domain=${encodeURIComponent(domain)}`);
}
