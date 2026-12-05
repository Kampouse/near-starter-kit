const contractPerNetwork = {
  mainnet: 'hello.near-examples.near',
  testnet: 'hello.near-examples.testnet',
};

export const NetworkId = 'testnet';
export const HelloNearContract = contractPerNetwork[NetworkId];

// FastNEAR KV — the links list lives on mainnet, written through the Hot wallet.
export const KvNetworkId = 'mainnet';
export const KvApiUrl = 'https://kv.main.fastnear.com';
export const KvContract = 'kv.kampouse.near';
// The list belongs to this account's KV namespace: KV scopes writes by
// predecessor, so only jemartel.near's keys can write it.
export const KvLinksOwner = 'jemartel.near';
export const KvLinksPrefix = 'links/';
