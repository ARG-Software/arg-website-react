export type TlsTriState = 'accepted' | 'rejected' | 'inconclusive';

export type TlsVersionName = 'TLSv1.0' | 'TLSv1.1' | 'TLSv1.2' | 'TLSv1.3';

export interface ITlsCertificate {
  role: 'leaf' | 'intermediate' | 'root';
  subject: string;
  validTo: string;
  crypto: {
    publicKeyLabel: string;
    curve: string | null;
  };
}

// What one probe of a public host on port 443 observed.
export interface ITlsPosture {
  tlsVersion: string | null;
  keyExchangeGroup: string | null;
  minTlsVersion: TlsVersionName | 'inconclusive';
  acceptsRsaKeyExchange: TlsTriState;
  chain: ITlsCertificate[];
}

export interface ITlsPostureProvider {
  // Rejects when the host cannot be resolved to a public address or never completes a handshake.
  probe(hostname: string): Promise<ITlsPosture>;
}
