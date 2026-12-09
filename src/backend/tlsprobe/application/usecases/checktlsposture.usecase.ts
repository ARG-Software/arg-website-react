import { isIP } from 'node:net';

import { TlsProbeError } from '../errors.js';
import type { ITlsCertificate, ITlsPosture, ITlsPostureProvider } from '../ports/itlsposture.provider.js';

const HOSTNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/u;
const INTERNAL_SUFFIXES = ['.local', '.internal', '.localhost'];

export interface ITlsPostureReport {
  domain: string;
  scannedAt: string;
  raw: Omit<ITlsPosture, 'chain'>;
  chain: ITlsCertificate[];
}

export class CheckTlsPostureUseCase {
  constructor(private readonly probe: ITlsPostureProvider) {}

  async execute(domain: string): Promise<ITlsPostureReport> {
    const hostname = this.normalizeHostname(domain);
    let posture: ITlsPosture;

    try {
      posture = await this.probe.probe(hostname);
    } catch (error) {
      throw new TlsProbeError(
        502,
        'tls_probe_failed',
        'TLS probe failed',
        error instanceof Error ? error.message : 'Could not complete a TLS handshake on port 443.'
      );
    }

    const { chain, ...raw } = posture;
    return { domain: hostname, scannedAt: new Date().toISOString(), raw, chain };
  }

  // Accepts a bare host or a URL and keeps only a public DNS name: raw IPs and internal names never reach a socket.
  private normalizeHostname(domain: string): string {
    const hostname = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//u, '')
      .split(/[/?#]/u)[0]
      .replace(/:\d+$/u, '')
      .replace(/\.$/u, '');

    if (!hostname || hostname.length > 253 || isIP(hostname) || !HOSTNAME_PATTERN.test(hostname)) {
      throw new TlsProbeError(400, 'invalid_domain', 'Invalid domain', 'Pass a public domain name such as arg.software.');
    }
    if (INTERNAL_SUFFIXES.some(suffix => hostname.endsWith(suffix))) {
      throw new TlsProbeError(400, 'blocked_domain', 'Blocked domain', 'Local and internal domains cannot be probed.');
    }

    return hostname;
  }
}
