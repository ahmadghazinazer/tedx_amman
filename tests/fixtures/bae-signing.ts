import { generateKeyPairSync } from 'node:crypto';

export function makeBaeSigningFixture(environment: 'production'|'sandbox', kid = 'fixture-key') {
  const {publicKey,privateKey} = generateKeyPairSync('rsa',{modulusLength:2048});
  const key = {...publicKey.export({format:'jwk'}),kid};
  const settings = {environment,transactionClaim:'payment',issuer:'fixture-issuer',audience:'fixture-audience'};
  return {privateKey,key,settings,config:JSON.stringify(settings)};
}
