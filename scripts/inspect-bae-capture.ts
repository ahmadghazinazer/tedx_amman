import { requestBankCapture } from '../netlify/shared/card-gateway';
import { verifyCaptureContext } from '../netlify/shared/bae-signatures';

// Operator-only. Request a sandbox capture context without opening a payment
// form, collecting card details, creating a reservation, or exposing the JWT.
async function inspect() {
  const { ETIHAD_ENV, ETIHAD_AUTH_TOKEN, ALLOWED_ORIGIN, CONTEXT } = process.env;
  if (CONTEXT === 'production' || ETIHAD_ENV !== 'sandbox' || !ETIHAD_AUTH_TOKEN || !ALLOWED_ORIGIN) {
    throw new Error('Set ETIHAD_ENV=sandbox, the sandbox ETIHAD_AUTH_TOKEN and approved ALLOWED_ORIGIN.');
  }
  const context = await requestBankCapture('sandbox', ETIHAD_AUTH_TOKEN, ALLOWED_ORIGIN, 1, 'JOD');
  const verified = await verifyCaptureContext(context.token, 'sandbox');
  console.log(JSON.stringify({environment:'sandbox', signatureVerified:true, captureContextIdPresent:true, sessionVerificationKeyPresent:Boolean(verified.resultJwk),
    captureSigner:verified.signingKeyId, expiresAt:verified.expiresAt, sdkOrigin:new URL(context.clientLibrary).origin,
    sdkIntegrityAlgorithm:context.clientLibraryIntegrity.split('-')[0]}, null, 2));
}

inspect().catch(() => {
  console.error('Sandbox capture inspection failed. Check the sandbox credential, origin, and bank configuration.');
  process.exitCode = 1;
});
