import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('authenticated ciphertext quarantine is private, deduplicated and retained for seven days', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
      CREATE FUNCTION public.require_bae_environment(text) RETURNS void LANGUAGE sql AS 'SELECT';`);
    await db.exec(await readFile(new URL('../setup_db_phase71_bank_webhook_quarantine.sql',import.meta.url),'utf8'));
    for (const role of ['anon','authenticated']) {
      await db.exec('SET ROLE '+role);
      await assert.rejects(db.query("SELECT quarantine_bae_notification('a.b.c.d.e')"));
      await assert.rejects(db.query('SELECT * FROM bae_webhook_quarantine'));
      await db.exec('RESET ROLE');
    }
    await db.exec('SET ROLE service_role');
    await db.query("SELECT quarantine_bae_notification('a.b.c.d.e')");
    await db.query("SELECT quarantine_bae_notification('a.b.c.d.e')");
    await db.query("SELECT quarantine_bae_notification('fresh.b.c.d.e')");
    await assert.rejects(db.query("SELECT quarantine_bae_notification('plaintext')"),/Invalid notification ciphertext/);
    await assert.rejects(db.query('SELECT ciphertext FROM bae_webhook_quarantine'));
    await db.exec('RESET ROLE');
    assert.equal((await db.query('SELECT digest FROM bae_webhook_quarantine')).rows.length,2);
    await db.exec("UPDATE bae_webhook_quarantine SET received_at = now() - interval '8 days' WHERE ciphertext='a.b.c.d.e'");
    await db.exec('SET ROLE service_role; SELECT prune_bae_notification_quarantine(); RESET ROLE');
    assert.deepEqual((await db.query('SELECT ciphertext FROM bae_webhook_quarantine')).rows,[{ciphertext:'fresh.b.c.d.e'}]);
  } finally { await db.close(); }
});

test('production registration request builder uses the bank guide’s key roles and retry policy offline',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tedx-bae-certificate-'));
  try {
    const cert=join(dir,'public.pem');
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','90','-subj','/CN=test-key/O=test-org/C=JO',
      '-keyout',join(dir,'private.pem'),'-out',cert],{stdio:'ignore'});
    const requests=JSON.parse(execFileSync(process.execPath,['scripts/payments/webhook-registration.mjs','test-org','test-key',cert],{encoding:'utf8'}));
    assert.equal(requests.length,4);
    const [catalog,signing,encryption,subscription]=requests;
    assert.equal(catalog.method,'GET');
    assert.deepEqual([signing.body.keyInformation.provider,signing.body.keyInformation.tenant],['nrtd','test-org']);
    assert.deepEqual([encryption.body.keyInformation.provider,encryption.body.keyInformation.tenant],['test-org','nrtd']);
    assert.equal(encryption.body.keyInformation.expiryDuration,'90');
    assert.equal(subscription.body.securityPolicy.securityType,'key');
    assert.equal(subscription.body.notificationScope,'SELF');
    assert.deepEqual(subscription.body.products,[{productId:'unifiedCheckout',eventTypes:['uc.orders.transactionresults']}]);
    assert.deepEqual(subscription.body.retryPolicy,{algorithm:'ARITHMETIC',firstRetry:1,interval:1,numberOfRetries:3,
      deactivateFlag:'false',repeatSequenceCount:0,repeatSequenceWaitTime:0});
    assert.ok(!JSON.stringify(requests).includes('PRIVATE KEY'));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
