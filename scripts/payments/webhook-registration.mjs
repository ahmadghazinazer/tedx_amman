// Offline request builder for the CyberSource API Reference or SDK.
import { readFile } from 'node:fs/promises';
import { X509Certificate } from 'node:crypto';

const [organizationId, restKeyId, certificatePath] = process.argv.slice(2);
if (![organizationId, restKeyId].every(value => /^[\w.-]{1,128}$/.test(value || '')) || !certificatePath || process.argv.length !== 5) {
  throw new Error('Usage: node scripts/payments/webhook-registration.mjs ORGANIZATION_ID REST_KEY_ID certificate.pem');
}
const pem = await readFile(certificatePath, 'utf8');
if (pem.includes('PRIVATE KEY')) throw new Error('Supply the public certificate file only.');
const cert = new X509Certificate(pem);
const subject = cert.subject.split('\n');
if (!subject.includes('CN=' + restKeyId) || !subject.includes('O=' + organizationId) || !subject.includes('C=JO')) {
  throw new Error('Certificate subject must match the REST key ID, organization ID and JO country.');
}
if (cert.publicKey.asymmetricKeyType !== 'rsa' || cert.publicKey.asymmetricKeyDetails?.modulusLength !== 2048 ||
    Date.parse(cert.validFrom) > Date.now() || Date.parse(cert.validTo) <= Date.now()) {
  throw new Error('Expected a currently valid RSA-2048 public certificate.');
}
const host = 'https://api.cybersource.com';
const site = 'https://tedxamman.org';
const product = {productId: 'unifiedCheckout', eventTypes: ['uc.orders.transactionresults']};
const requests = [
  {method: 'GET', url: host + '/notification-subscriptions/v2/products/' + encodeURIComponent(organizationId)},
  {method: 'POST', url: host + '/kms/egress/v2/keys-sym', body: {
    clientRequestAction: 'CREATE', keyInformation: {provider: 'nrtd', tenant: organizationId, keyType: 'sharedSecret', organizationId},
  }},
  {method: 'POST', url: host + '/kms/egress/v2/keys-asym', body: {
    clientRequestAction: 'STORE', keyInformation: {provider: organizationId, tenant: 'nrtd', keyType: 'publickey', organizationId,
      pub: cert.raw.toString('base64'), expiryDuration: '90'},
  }},
  {method: 'POST', url: host + '/notification-subscriptions/v2/webhooks', body: {
    name: 'TEDxAmman ticket payments', description: 'TEDxAmman ticket payment confirmations', organizationId, products: [product],
    webhookUrl: site + '/webhooks/cybersource', healthCheckUrl: site + '/webhooks/health',
    deactivateflag: 'true', notificationScope: 'SELF',
    retryPolicy: {algorithm:'ARITHMETIC',firstRetry:1,interval:1,numberOfRetries:3,deactivateFlag:'false',
      repeatSequenceCount:0,repeatSequenceWaitTime:0},
    securityPolicy: {securityType: 'key'},
  }},
];
console.log(JSON.stringify(requests, null, 2));
