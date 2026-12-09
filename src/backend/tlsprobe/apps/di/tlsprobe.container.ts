import { createTlsProbeContainer } from './createtlsprobe.container.js';

export type TlsProbeContainer = ReturnType<typeof createTlsProbeContainer>;

let container: TlsProbeContainer | null = null;

export function getTlsProbeContainer(): TlsProbeContainer {
  container ||= createTlsProbeContainer();
  return container;
}
