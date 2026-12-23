/**
 * One-time, env-guarded, idempotent cleanup script to release stale device bindings
 * (registeredDeviceHash / deviceDnaHash) from `ethio_escrow_state` (row id = 'main').
 *
 * SAFETY GUARANTEES:
 * - Refuses to run unless ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1 is set.
 * - Requires at least one explicit selector:
 *     CLEAR_SEED_ACCOUNTS=1      (only the 3 seed accounts: usr_client_selam, usr_merchant_addisfx, usr_arb_council)
 *     TARGET_USER_ID=id1,id2     (explicit user IDs)
 *     TARGET_DEVICE_HASH=sha256  (64-char hex matching user.registeredDeviceHash)
 *     TARGET_DEVICE_DNA_HASH=hex (64-char hex matching user.deviceDnaHash)
 * - Never deletes any user record, balance, escrow, offer, or withdrawal.
 * - Never logs DATABASE_URL, password hashes, or full raw device hashes.
 * - Idempotent: performs zero writes when no matching bindings remain.
 * - Uses optimistic locking (`WHERE id = 'main' AND updated_at = $3`) so concurrent writes are never clobbered.
 * - Supports `--dry-run` (or `DRY_RUN=1`) to preview changes with zero DB writes.
 *
 * Usage (preview first):
 *   ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1 CLEAR_SEED_ACCOUNTS=1 DRY_RUN=1 node scripts/release-device-lock.mjs
 *
 * Usage (apply):
 *   ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1 CLEAR_SEED_ACCOUNTS=1 node scripts/release-device-lock.mjs
 */

import crypto from 'crypto';
import 'dotenv/config';

const SEED_USER_IDS = new Set([
  'usr_client_selam',
  'usr_merchant_addisfx',
  'usr_arb_council',
]);

const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;

function fail(message, code = 1) {
  console.error(`[release-device-lock] ERROR: ${message}`);
  process.exit(code);
}

function prefixHash(value) {
  return typeof value === 'string' && value.length >= 12
    ? `${value.slice(0, 12)}...`
    : '(set)';
}

function parseCsvSet(raw) {
  return new Set(
    String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function validateSha256Env(name, raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return '';
  if (!SHA256_HEX_RE.test(val)) {
    fail(`${name} must be a 64-character lowercase hex SHA-256 hash.`);
  }
  return val;
}

async function createDbAdapter(databaseUrl) {
  // Prefer `pg` when installed (standard Railway/Postgres TCP connection strings).
  try {
    const pgMod = await import('pg');
    const Client = pgMod.Client || pgMod.default?.Client;
    if (Client) {
      const isLocal = /localhost|127\.0\.0\.1/i.test(databaseUrl);
      const client = new Client({
        connectionString: databaseUrl,
        ssl: isLocal ? false : { rejectUnauthorized: false },
      });
      await client.connect();
      return {
        engine: 'pg (TCP Postgres)',
        async query(sql, params = []) {
          const res = await client.query(sql, params);
          return res.rows;
        },
        async close() {
          await client.end().catch(() => undefined);
        },
      };
    }
  } catch (err) {
    // Only fall through if `pg` is simply not installed.
    const code = err && typeof err === 'object' ? err.code : '';
    if (code !== 'ERR_MODULE_NOT_FOUND' && code !== 'MODULE_NOT_FOUND') {
      throw err;
    }
  }

  // Fallback to @neondatabase/serverless (already in package.json for Neon HTTP URLs).
  try {
    const { neon } = await import('@neondatabase/serverless');
    const sqlClient = neon(databaseUrl);
    return {
      engine: '@neondatabase/serverless (HTTP)',
      async query(sql, params = []) {
        return await sqlClient.query(sql, params);
      },
      async close() {
        // stateless HTTP client
      },
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    fail(
      `Could not initialize Postgres client (${detail}). For standard Railway TCP Postgres, run: npm install --no-save pg`
    );
  }
}

async function main() {
  if (process.env.ETHIO_ESCROW_RELEASE_DEVICE_LOCK !== '1') {
    fail(
      'Refusing to run without guard env var ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1. ' +
        'Example: ETHIO_ESCROW_RELEASE_DEVICE_LOCK=1 CLEAR_SEED_ACCOUNTS=1 DRY_RUN=1 node scripts/release-device-lock.mjs'
    );
  }

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    fail('DATABASE_URL environment variable is required.');
  }

  const dryRun =
    process.env.DRY_RUN === '1' ||
    process.env.DRY_RUN === 'true' ||
    process.argv.includes('--dry-run');

  const clearSeedAccounts = process.env.CLEAR_SEED_ACCOUNTS === '1';
  const targetUserIds = parseCsvSet(process.env.TARGET_USER_ID);
  const targetDeviceHash = validateSha256Env(
    'TARGET_DEVICE_HASH',
    process.env.TARGET_DEVICE_HASH
  );
  const targetDeviceDnaHash = validateSha256Env(
    'TARGET_DEVICE_DNA_HASH',
    process.env.TARGET_DEVICE_DNA_HASH
  );

  if (clearSeedAccounts) {
    for (const id of SEED_USER_IDS) targetUserIds.add(id);
  }

  if (
    targetUserIds.size === 0 &&
    !targetDeviceHash &&
    !targetDeviceDnaHash
  ) {
    fail(
      'Provide at least one explicit target: CLEAR_SEED_ACCOUNTS=1, TARGET_USER_ID=id1,id2, ' +
        'TARGET_DEVICE_HASH=<64-hex>, or TARGET_DEVICE_DNA_HASH=<64-hex>.'
    );
  }

  const db = await createDbAdapter(databaseUrl);
  try {
    console.log(`[release-device-lock] Connected using ${db.engine}`);
    console.log(`[release-device-lock] Mode: ${dryRun ? 'DRY RUN (no DB write)' : 'APPLY'}`);

    const rows = await db.query(
      'SELECT data, updated_at::text AS updated_at_raw FROM ethio_escrow_state WHERE id = $1',
      ['main']
    );

    if (!rows || rows.length === 0 || !rows[0]?.data) {
      fail("Row id='main' not found in table ethio_escrow_state.");
    }

    const originalUpdatedAt = rows[0].updated_at_raw;
    const state =
      typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;

    if (!state || typeof state !== 'object' || !state.users || typeof state.users !== 'object') {
      fail('ethio_escrow_state.data does not contain a valid users object.');
    }

    const now = new Date().toISOString();
    const changes = [];

    for (const [id, user] of Object.entries(state.users)) {
      if (!user || typeof user !== 'object') continue;

      const userMatchesFilter = targetUserIds.has(id);
      const deviceMatches =
        Boolean(targetDeviceHash) &&
        typeof user.registeredDeviceHash === 'string' &&
        user.registeredDeviceHash.toLowerCase() === targetDeviceHash;
      const dnaMatches =
        Boolean(targetDeviceDnaHash) &&
        typeof user.deviceDnaHash === 'string' &&
        user.deviceDnaHash.toLowerCase() === targetDeviceDnaHash;

      if (!userMatchesFilter && !deviceMatches && !dnaMatches) continue;

      const clearedFields = [];
      const clearedSummary = {};

      if (user.registeredDeviceHash !== undefined && user.registeredDeviceHash !== null) {
        const shouldClearDevice =
          userMatchesFilter || deviceMatches || dnaMatches;
        if (shouldClearDevice) {
          clearedSummary.registeredDeviceHash = prefixHash(user.registeredDeviceHash);
          clearedFields.push('registeredDeviceHash');
        }
      }

      if (user.deviceDnaHash !== undefined && user.deviceDnaHash !== null) {
        const shouldClearDna =
          userMatchesFilter || deviceMatches || dnaMatches;
        if (shouldClearDna) {
          clearedSummary.deviceDnaHash = prefixHash(user.deviceDnaHash);
          clearedFields.push('deviceDnaHash');
        }
      }

      if (clearedFields.length === 0) continue;

      changes.push({
        userId: id,
        identifier: user.identifier || '(unknown)',
        isSeedAccount: SEED_USER_IDS.has(id),
        clearedFields,
        clearedSummary,
      });

      if (!dryRun) {
        delete user.registeredDeviceHash;
        delete user.deviceDnaHash;
        user.tokenVersion = (user.tokenVersion || 1) + 1;
        user.deviceResetCount = (user.deviceResetCount || 0) + 1;

        if (!Array.isArray(user.activityLog)) user.activityLog = [];
        user.activityLog.unshift({
          id: 'act_' + crypto.randomUUID().slice(0, 10),
          action: 'SCRIPT_DEVICE_RESET',
          details: `One-time maintenance cleared stale device binding (${clearedFields.join(', ')})`,
          createdAt: now,
        });
        if (user.activityLog.length > 60) {
          user.activityLog = user.activityLog.slice(0, 60);
        }

        if (!Array.isArray(state.securityEvents)) state.securityEvents = [];
        state.securityEvents.unshift({
          id: 'sec_' + crypto.randomUUID().slice(0, 10),
          severity: 'LOW',
          type: 'ADMIN_DEVICE_LOCK_RESET',
          ipAddress: '127.0.0.1',
          userId: id,
          path: 'scripts/release-device-lock.mjs',
          details: `One-time maintenance script cleared ${clearedFields.join(', ')} for ${user.fullName || id} (${id}).`,
          actionTaken: 'LOGGED',
          createdAt: now,
        });
        if (state.securityEvents.length > 250) {
          state.securityEvents = state.securityEvents.slice(0, 250);
        }
      }
    }

    if (changes.length === 0) {
      console.log('[release-device-lock] No matching device bindings found (already clean — zero writes).');
      return;
    }

    console.log('[release-device-lock] Matched account(s):');
    for (const c of changes) {
      console.log(
        `  - ${c.userId} (${c.identifier}) [seed=${c.isSeedAccount}] cleared=${c.clearedFields.join(', ')} details=${JSON.stringify(c.clearedSummary)}`
      );
    }

    if (dryRun) {
      console.log('[release-device-lock] DRY RUN complete. Re-run without DRY_RUN=1 to persist these changes.');
      return;
    }

    const updatedRows = await db.query(
      `UPDATE ethio_escrow_state
       SET data = $1::jsonb, updated_at = NOW()
       WHERE id = $2 AND updated_at = $3::timestamptz
       RETURNING updated_at::text AS updated_at_raw`,
      [JSON.stringify(state), 'main', originalUpdatedAt]
    );

    if (!updatedRows || updatedRows.length === 0) {
      fail(
        'Concurrent modification detected on ethio_escrow_state (updated_at changed while running). ' +
          'No changes were written — please re-run the script.'
      );
    }

    console.log(
      `[release-device-lock] SUCCESS: Updated row id='main' (new updated_at=${updatedRows[0].updated_at_raw}). ` +
        `Cleared bindings on ${changes.length} account(s). Zero users, balances, or escrows deleted.`
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  if (/pg|connect|ECONNREFUSED|ENOTFOUND/i.test(msg)) {
    fail(
      `${msg} — If using a Railway TCP Postgres URL, install the optional driver temporarily: npm install --no-save pg`
    );
  }
  fail(msg);
});
