import { NearConnector } from '@hot-labs/near-connect';

// Official FastNEAR connector — replaces better-near-auth for wallet connect + signing.
// mainnet is where the KV contract lives. No `features` filter: setting one hides every
// wallet whose manifest doesn't advertise that exact capability.
export const nearConnector = new NearConnector({
  network: 'mainnet',
});
