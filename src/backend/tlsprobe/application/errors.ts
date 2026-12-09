// A probe request that failed for a reason the caller should see: `title` is the short
// problem-details title the ARG Architect extension shows in its report.
export class TlsProbeError extends Error {
  retryAfterSeconds?: number;

  constructor(
    readonly statusCode: number,
    readonly code: string,
    readonly title: string,
    message: string
  ) {
    super(message);
    this.name = 'TlsProbeError';
  }
}
