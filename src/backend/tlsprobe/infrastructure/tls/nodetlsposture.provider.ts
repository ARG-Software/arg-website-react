// Ported from the MIT-licensed TLS probe of ismywebsitepostquantum.vercel.app
// (https://github.com/rauchg/ismywebsitepostquantum, Copyright (c) 2026 Guillermo Rauch), reduced to
// what the ARG Architect report reads and bounded so one probe fits a synchronous Netlify Function.
import { generateKeyPairSync, randomBytes, X509Certificate } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { connect as connectTcp, isIPv4, isIPv6 } from 'node:net';
import { connect as connectTls, type DetailedPeerCertificate, type TLSSocket } from 'node:tls';

import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';

import type {
  ITlsCertificate,
  ITlsPosture,
  ITlsPostureProvider,
  TlsTriState,
  TlsVersionName,
} from '../../application/ports/itlsposture.provider.js';

const PORT = 443;
// Every handshake runs in parallel; only a server that rejects the post-quantum hello costs a
// second sequential one, so a probe stays under the DNS lookup plus 7 seconds.
const KEY_EXCHANGE_TIMEOUT_MS = 4_000;
const CLASSICAL_RETRY_TIMEOUT_MS = 3_000;
const CERTIFICATE_TIMEOUT_MS = 4_000;
const VERSION_PROBE_TIMEOUT_MS = 2_500;
const MAX_SERVER_HELLO_BYTES = 65_536;
const MAX_CHAIN_LENGTH = 8;

const NAMED_GROUPS: Record<number, string> = {
  0x11ec: 'X25519MLKEM768',
  0x11eb: 'SecP256r1MLKEM768',
  0x11ed: 'SecP384r1MLKEM1024',
  0x0202: 'MLKEM1024',
  0x0201: 'MLKEM768',
  0x0200: 'MLKEM512',
  0x6399: 'X25519Kyber768Draft00',
  0x001d: 'X25519',
  0x0017: 'secp256r1 (P-256)',
  0x0018: 'secp384r1 (P-384)',
  0x0019: 'secp521r1 (P-521)',
};

const PQ_GROUPS = [0x11ec, 0x11eb, 0x11ed, 0x0202, 0x0201, 0x0200, 0x6399];
const CLASSICAL_GROUPS = [0x001d, 0x0017, 0x0018, 0x0019];

const VERSION_NAMES: Record<number, TlsVersionName> = {
  0x0301: 'TLSv1.0',
  0x0302: 'TLSv1.1',
  0x0303: 'TLSv1.2',
  0x0304: 'TLSv1.3',
};

const MODERN_CIPHERS = [0x1302, 0x1303, 0x1301, 0xc02c, 0xc030, 0xcca9, 0xcca8, 0xc02b, 0xc02f, 0x009d, 0x009c];
const LEGACY_CIPHERS = [0xc02f, 0xc030, 0xc02b, 0xc02c, 0xc013, 0xc014, 0xc009, 0xc00a, 0x009d, 0x009c, 0x0035, 0x002f, 0x000a];
// RSA key transport only: a server that accepts one of these offers no forward secrecy.
const STATIC_RSA_CIPHERS = [0x009d, 0x009c, 0x0035, 0x002f, 0x000a];

const MODERN_SIGNATURE_ALGORITHMS = [
  0x0403, 0x0804, 0x0401, 0x0503, 0x0805, 0x0501, 0x0603, 0x0806, 0x0601, 0x0809, 0x080a, 0x080b, 0x0807,
  0x0808, 0x0904, 0x0905, 0x0906,
];
const LEGACY_SIGNATURE_ALGORITHMS = [
  0x0403, 0x0804, 0x0401, 0x0503, 0x0805, 0x0501, 0x0603, 0x0806, 0x0601, 0x0809, 0x080a, 0x080b, 0x0807,
  0x0808, 0x0201, 0x0203,
];

const CURVE_NAMES: Record<string, string> = {
  prime256v1: 'P-256',
  secp384r1: 'P-384',
  secp521r1: 'P-521',
};

interface IServerHello {
  version: TlsVersionName | null;
  group: string | null;
}

type HelloExchange =
  | { kind: 'hello'; hello: IServerHello }
  | { kind: 'alert' }
  | { kind: 'failed'; connected: boolean; reason: string };

interface ICertificateProbe {
  chain: ITlsCertificate[];
  ephemeralKeyName: string | null;
}

interface IKeyShares {
  x25519: Buffer;
  x25519MlKem768: Buffer;
}

export class NodeTlsPostureProvider implements ITlsPostureProvider {
  private keyShares: IKeyShares | null = null;

  async probe(hostname: string): Promise<ITlsPosture> {
    const ip = await this.resolvePublicIp(hostname);

    const [keyExchange, certificates, tls10, tls11, tls12, staticRsa] = await Promise.all([
      this.probeKeyExchange(ip, hostname),
      this.probeCertificates(ip, hostname).catch((): ICertificateProbe => ({ chain: [], ephemeralKeyName: null })),
      this.probeVersion(ip, this.buildLegacyHello(hostname, 0x01, LEGACY_CIPHERS), 'TLSv1.0'),
      this.probeVersion(ip, this.buildLegacyHello(hostname, 0x02, LEGACY_CIPHERS), 'TLSv1.1'),
      this.probeVersion(ip, this.buildLegacyHello(hostname, 0x03, LEGACY_CIPHERS), 'TLSv1.2'),
      this.probeVersion(ip, this.buildLegacyHello(hostname, 0x03, STATIC_RSA_CIPHERS), 'TLSv1.2'),
    ]);

    return {
      tlsVersion: keyExchange.version,
      keyExchangeGroup: keyExchange.group ?? this.groupFromEphemeralKey(certificates.ephemeralKeyName),
      minTlsVersion: this.minimumVersion(keyExchange.version, tls10, tls11, tls12),
      acceptsRsaKeyExchange: staticRsa,
      chain: certificates.chain,
    };
  }

  // Connects to the address it checked, so a hostname can never point the probe at a private network.
  private async resolvePublicIp(hostname: string): Promise<string> {
    let addresses: { address: string; family: number }[];
    try {
      addresses = await lookup(hostname, { all: true });
    } catch {
      throw new Error(`Could not resolve DNS for ${hostname}.`);
    }

    const publicAddress = [...addresses]
      .sort((a, b) => a.family - b.family)
      .find(address => !this.isPrivateOrReservedIp(address.address));
    if (!publicAddress) throw new Error(`${hostname} does not resolve to a public address.`);

    return publicAddress.address;
  }

  private isPrivateOrReservedIp(ip: string): boolean {
    if (isIPv4(ip)) {
      const [a, b, c] = ip.split('.').map(Number);
      return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 0 && (c === 0 || c === 2)) ||
        (a === 192 && b === 88 && c === 99) ||
        (a === 192 && b === 168) ||
        (a === 198 && (b === 18 || b === 19)) ||
        (a === 198 && b === 51 && c === 100) ||
        (a === 203 && b === 0 && c === 113)
      );
    }
    if (!isIPv6(ip)) return true;

    const normalized = ip.toLowerCase();
    if (normalized.startsWith('::ffff:')) return this.isPrivateOrReservedIp(normalized.slice(7));
    return (
      normalized === '::' ||
      normalized === '::1' ||
      /^f[cd]/u.test(normalized) ||
      /^fe[89ab]/u.test(normalized) ||
      normalized.startsWith('ff') ||
      normalized.startsWith('64:ff9b:') ||
      normalized.startsWith('2001:db8:')
    );
  }

  // Offers the post-quantum groups first; only a protocol alert retries with classical groups alone,
  // so a network error never reads as a server without post-quantum support.
  private async probeKeyExchange(ip: string, hostname: string): Promise<IServerHello> {
    let exchange = await this.exchangeHello(ip, this.buildModernHello(hostname, true), KEY_EXCHANGE_TIMEOUT_MS);
    if (exchange.kind === 'alert') {
      exchange = await this.exchangeHello(ip, this.buildModernHello(hostname, false), CLASSICAL_RETRY_TIMEOUT_MS);
    }
    if (exchange.kind === 'hello') return exchange.hello;

    throw new Error(
      exchange.kind === 'alert'
        ? 'The server rejected every TLS 1.2 and TLS 1.3 handshake on port 443.'
        : `Could not complete a TLS handshake on port 443 (${exchange.reason}).`
    );
  }

  private async probeVersion(ip: string, hello: Buffer, expected: TlsVersionName): Promise<TlsTriState> {
    const exchange = await this.exchangeHello(ip, hello, VERSION_PROBE_TIMEOUT_MS);
    if (exchange.kind === 'hello') return exchange.hello.version === expected ? 'accepted' : 'rejected';
    if (exchange.kind === 'alert') return 'rejected';
    // A server that resets an established connection refused the hello; anything else proves nothing.
    return exchange.connected && exchange.reason !== 'timed out' ? 'rejected' : 'inconclusive';
  }

  private minimumVersion(
    negotiated: TlsVersionName | null,
    tls10: TlsTriState,
    tls11: TlsTriState,
    tls12: TlsTriState
  ): TlsVersionName | 'inconclusive' {
    if (tls10 === 'accepted' || negotiated === 'TLSv1.0') return 'TLSv1.0';
    if (tls11 === 'accepted' || negotiated === 'TLSv1.1') return 'TLSv1.1';
    if (tls10 === 'inconclusive' || tls11 === 'inconclusive') return 'inconclusive';
    if (tls12 === 'accepted' || negotiated === 'TLSv1.2') return 'TLSv1.2';
    if (tls12 === 'rejected' && negotiated === 'TLSv1.3') return 'TLSv1.3';
    return 'inconclusive';
  }

  // Sends one ClientHello over a raw socket and reads the answer up to the ServerHello; the
  // handshake is never completed, so no application data is exchanged.
  private exchangeHello(ip: string, hello: Buffer, timeoutMs: number): Promise<HelloExchange> {
    return new Promise(resolve => {
      const socket = connectTcp({ host: ip, port: PORT });
      let received = Buffer.alloc(0);
      let connected = false;
      let settled = false;

      const finish = (exchange: HelloExchange) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        resolve(exchange);
      };
      const timer = setTimeout(() => finish({ kind: 'failed', connected, reason: 'timed out' }), timeoutMs);

      socket.on('connect', () => {
        connected = true;
        socket.write(hello);
      });
      socket.on('data', (chunk: Buffer) => {
        received = Buffer.concat([received, chunk]);
        const parsed = this.parseServerHello(received);
        if (parsed) finish(parsed);
        else if (received.length > MAX_SERVER_HELLO_BYTES) {
          finish({ kind: 'failed', connected, reason: 'oversized response' });
        }
      });
      socket.on('error', (error: NodeJS.ErrnoException) =>
        finish({ kind: 'failed', connected, reason: error.code ?? error.message })
      );
      socket.on('close', () => finish({ kind: 'failed', connected, reason: 'connection closed' }));
    });
  }

  // Returns null until the first handshake message is complete.
  private parseServerHello(buffer: Buffer): HelloExchange | null {
    const handshake: Buffer[] = [];
    let offset = 0;

    while (offset + 5 <= buffer.length) {
      const contentType = buffer[offset];
      const length = buffer.readUInt16BE(offset + 3);
      if (offset + 5 + length > buffer.length) return null;
      if (contentType === 0x15) return { kind: 'alert' };
      if (contentType === 0x16) handshake.push(buffer.subarray(offset + 5, offset + 5 + length));
      offset += 5 + length;

      const message = Buffer.concat(handshake);
      const messageLength = message.length >= 4 ? message.readUIntBE(1, 3) : -1;
      if (message[0] === 0x02 && message.length >= 4 + messageLength) {
        return { kind: 'hello', hello: this.readServerHello(message.subarray(4, 4 + messageLength)) };
      }
    }

    return null;
  }

  private readServerHello(body: Buffer): IServerHello {
    let position = 34; // legacy version and server random
    position += 1 + body[position]; // session id
    position += 3; // cipher suite and compression method

    let version = body.readUInt16BE(0);
    let groupId: number | null = null;

    if (position + 2 <= body.length) {
      const end = Math.min(position + 2 + body.readUInt16BE(position), body.length);
      position += 2;
      while (position + 4 <= end) {
        const type = body.readUInt16BE(position);
        const length = body.readUInt16BE(position + 2);
        const data = body.subarray(position + 4, position + 4 + length);
        position += 4 + length;

        if (type === 0x002b && data.length >= 2) version = data.readUInt16BE(0);
        if (type === 0x0033 && data.length >= 2) groupId = data.readUInt16BE(0);
      }
    }

    // A HelloRetryRequest carries no key, but its key_share still names the group the server picked.
    const group = groupId === null ? null : (NAMED_GROUPS[groupId] ?? `Group 0x${groupId.toString(16).padStart(4, '0')}`);
    return { version: VERSION_NAMES[version] ?? null, group };
  }

  private probeCertificates(ip: string, hostname: string): Promise<ICertificateProbe> {
    return new Promise((resolve, reject) => {
      const socket = connectTls({
        host: ip,
        port: PORT,
        servername: hostname,
        // The chain is inspected, not trusted: an invalid chain still has keys worth reporting.
        rejectUnauthorized: false,
        ALPNProtocols: ['h2', 'http/1.1'],
      });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error('Certificate inspection timed out.'));
      }, CERTIFICATE_TIMEOUT_MS);

      socket.on('secureConnect', () => {
        clearTimeout(timer);
        try {
          resolve({ chain: this.readChain(socket), ephemeralKeyName: this.ephemeralKeyName(socket) });
        } catch (error) {
          reject(error);
        } finally {
          socket.destroy();
        }
      });
      socket.on('error', error => {
        clearTimeout(timer);
        socket.destroy();
        reject(error);
      });
    });
  }

  private readChain(socket: TLSSocket): ITlsCertificate[] {
    const chain: ITlsCertificate[] = [];
    const seen = new Set<string>();
    let certificate: DetailedPeerCertificate | undefined = socket.getPeerCertificate(true);

    while (certificate?.raw?.length && chain.length < MAX_CHAIN_LENGTH && !seen.has(certificate.fingerprint256)) {
      seen.add(certificate.fingerprint256);
      const issuer: DetailedPeerCertificate | undefined = certificate.issuerCertificate;
      const selfSigned = issuer?.fingerprint256 === certificate.fingerprint256;
      const subject = this.distinguishedName(certificate.subject);
      // Cross-signed roots (ISRG Root X1, GTS Root R4) act as trust-store roots, not intermediates.
      const crossSignedRoot = chain.length > 0 && !selfSigned && /\broot\b/iu.test(subject);

      chain.push({
        role: chain.length === 0 ? 'leaf' : selfSigned || crossSignedRoot ? 'root' : 'intermediate',
        subject,
        validTo: new Date(certificate.valid_to).toISOString(),
        crypto: this.publicKey(certificate.raw),
      });

      certificate = selfSigned ? undefined : issuer;
    }

    return chain;
  }

  private distinguishedName(name: Record<string, string | string[]> | undefined): string {
    const commonName = this.firstValue(name?.CN);
    const organization = this.firstValue(name?.O);
    if (commonName && organization && commonName !== organization) return `${commonName} (${organization})`;
    return commonName || organization || 'Unknown';
  }

  private firstValue(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
  }

  private publicKey(raw: Buffer): ITlsCertificate['crypto'] {
    const key = new X509Certificate(raw).publicKey;
    const details = key.asymmetricKeyDetails ?? {};
    const type = key.asymmetricKeyType ?? 'unknown';

    if (type === 'rsa' || type === 'rsa-pss') {
      return { publicKeyLabel: details.modulusLength ? `RSA-${details.modulusLength}` : 'RSA', curve: null };
    }
    if (type === 'ec') {
      const curve = CURVE_NAMES[details.namedCurve ?? ''] ?? details.namedCurve ?? null;
      return { publicKeyLabel: curve ? `ECDSA ${curve}` : 'ECDSA', curve };
    }
    if (type === 'ed25519' || type === 'ed448') {
      const label = type === 'ed25519' ? 'Ed25519' : 'Ed448';
      return { publicKeyLabel: label, curve: label };
    }
    return { publicKeyLabel: type.toUpperCase(), curve: null };
  }

  private ephemeralKeyName(socket: TLSSocket): string | null {
    const info = socket.getEphemeralKeyInfo();
    return info && 'name' in info && typeof info.name === 'string' ? info.name : null;
  }

  // TLS 1.2 ServerHellos carry no key_share, so the group comes from the completed handshake.
  private groupFromEphemeralKey(name: string | null): string | null {
    const lower = name?.toLowerCase() ?? '';
    if (lower.includes('x25519')) return NAMED_GROUPS[0x001d];
    if (lower.includes('256')) return NAMED_GROUPS[0x0017];
    if (lower.includes('384')) return NAMED_GROUPS[0x0018];
    if (lower.includes('521')) return NAMED_GROUPS[0x0019];
    return null;
  }

  private buildModernHello(hostname: string, offerPostQuantum: boolean): Buffer {
    const shares = this.getKeyShares();
    const groups = offerPostQuantum ? [...PQ_GROUPS, ...CLASSICAL_GROUPS] : CLASSICAL_GROUPS;
    const keyShares = [
      ...(offerPostQuantum ? [this.keyShare(0x11ec, shares.x25519MlKem768)] : []),
      this.keyShare(0x001d, shares.x25519),
    ];
    const alpn = Buffer.concat([Buffer.from([2]), Buffer.from('h2'), Buffer.from([8]), Buffer.from('http/1.1')]);

    return this.clientHello(0x03, randomBytes(32), MODERN_CIPHERS, [
      this.serverNameExtension(hostname),
      this.extension(0x002b, Buffer.from([0x04, 0x03, 0x04, 0x03, 0x03])), // supported_versions: 1.3, 1.2
      this.listExtension(0x000a, groups),
      this.listExtension(0x000d, MODERN_SIGNATURE_ALGORITHMS),
      this.extension(0x000b, Buffer.from([0x01, 0x00])), // ec_point_formats: uncompressed
      this.extension(0x0010, Buffer.concat([this.u16(alpn.length), alpn])),
      this.extension(0x002d, Buffer.from([0x01, 0x01])), // psk_key_exchange_modes: psk_dhe_ke
      this.extension(0x0033, this.withLength16(Buffer.concat(keyShares))),
    ]);
  }

  private buildLegacyHello(hostname: string, minorVersion: 0x01 | 0x02 | 0x03, ciphers: number[]): Buffer {
    const extensions = [
      this.serverNameExtension(hostname),
      this.listExtension(0x000a, [0x0017, 0x0018, 0x0019, 0x001d]),
      this.extension(0x000b, Buffer.from([0x01, 0x00])),
      ...(minorVersion === 0x03 ? [this.listExtension(0x000d, LEGACY_SIGNATURE_ALGORITHMS)] : []),
    ];
    return this.clientHello(minorVersion, Buffer.alloc(0), ciphers, extensions);
  }

  private clientHello(minorVersion: number, sessionId: Buffer, ciphers: number[], extensions: Buffer[]): Buffer {
    const cipherBytes = Buffer.concat(ciphers.map(cipher => this.u16(cipher)));
    const body = Buffer.concat([
      Buffer.from([0x03, minorVersion]),
      randomBytes(32),
      Buffer.from([sessionId.length]),
      sessionId,
      this.withLength16(cipherBytes),
      Buffer.from([0x01, 0x00]), // compression methods: null
      this.withLength16(Buffer.concat(extensions)),
    ]);
    const handshake = Buffer.concat([Buffer.from([0x01]), this.u24(body.length), body]);
    return Buffer.concat([Buffer.from([0x16, 0x03, 0x01]), this.withLength16(handshake)]);
  }

  private serverNameExtension(hostname: string): Buffer {
    const name = Buffer.from(hostname, 'ascii');
    const entry = Buffer.concat([Buffer.from([0x00]), this.withLength16(name)]);
    return this.extension(0x0000, this.withLength16(entry));
  }

  private listExtension(type: number, values: number[]): Buffer {
    return this.extension(type, this.withLength16(Buffer.concat(values.map(value => this.u16(value)))));
  }

  private keyShare(group: number, share: Buffer): Buffer {
    return Buffer.concat([this.u16(group), this.withLength16(share)]);
  }

  private extension(type: number, body: Buffer): Buffer {
    return Buffer.concat([this.u16(type), this.withLength16(body)]);
  }

  private withLength16(body: Buffer): Buffer {
    return Buffer.concat([this.u16(body.length), body]);
  }

  private u16(value: number): Buffer {
    const bytes = Buffer.alloc(2);
    bytes.writeUInt16BE(value);
    return bytes;
  }

  private u24(value: number): Buffer {
    const bytes = Buffer.alloc(3);
    bytes.writeUIntBE(value, 0, 3);
    return bytes;
  }

  // Real keys, generated once per warm instance: a server may validate the ML-KEM share before answering.
  private getKeyShares(): IKeyShares {
    if (this.keyShares) return this.keyShares;

    const spki = generateKeyPairSync('x25519').publicKey.export({ format: 'der', type: 'spki' });
    const x25519 = Buffer.from(spki.subarray(spki.length - 32));
    // X25519MLKEM768 wire format: the ML-KEM-768 encapsulation key, then the X25519 key.
    const x25519MlKem768 = Buffer.concat([Buffer.from(ml_kem768.keygen().publicKey), x25519]);
    this.keyShares = { x25519, x25519MlKem768 };
    return this.keyShares;
  }
}
