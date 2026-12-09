import { createTlsProbeApi } from '../../src/backend/tlsprobe/apps/api/api.ts';

export const config = {
  path: '/api/tls-probe',
  method: ['GET', 'OPTIONS'],
};

export default createTlsProbeApi();
