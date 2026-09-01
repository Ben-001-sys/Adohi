#!/usr/bin/env node
/**
 * Creates the Adohi Vendure Keycloak clients if they do not exist.
 * Reads admin credentials from infrastructure/.env. Never prints secrets.
 */
import {readFileSync, appendFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const infraEnv = path.join(import.meta.dirname, '../../../../infrastructure/.env');
const serverEnv = path.join(import.meta.dirname, '../.env');

function parseEnv(file) {
    const values = {};
    for (const line of readFileSync(file, 'utf8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const index = trimmed.indexOf('=');
        if (index === -1) continue;
        values[trimmed.slice(0, index)] = trimmed.slice(index + 1);
    }
    return values;
}

function upsertEnv(file, updates) {
    const raw = readFileSync(file, 'utf8');
    let next = raw;
    for (const [key, value] of Object.entries(updates)) {
        const pattern = new RegExp(`^${key}=.*$`, 'm');
        if (pattern.test(next)) {
            next = next.replace(pattern, `${key}=${value}`);
        } else {
            next = `${next.trimEnd()}\n${key}=${value}\n`;
        }
    }
    writeFileSync(file, next);
}

const infra = parseEnv(infraEnv);
const hostname = (infra.KEYCLOAK_HOSTNAME || 'keycloak.emma.benuel.dedyn.io').replace(/^https?:\/\//, '');
const base = `https://${hostname}`;
const realm = 'sso-test';

const tokenResponse = await fetch(`${base}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
        grant_type: 'password',
        client_id: 'admin-cli',
        username: infra.KEYCLOAK_ADMIN_USERNAME,
        password: infra.KEYCLOAK_ADMIN_PASSWORD,
    }),
});

if (!tokenResponse.ok) {
    console.error('Keycloak admin token request failed', tokenResponse.status);
    process.exit(1);
}

const token = (await tokenResponse.json()).access_token;
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

async function ensureClient(definition) {
    const list = await fetch(`${base}/admin/realms/${realm}/clients?clientId=${encodeURIComponent(definition.clientId)}`, {
        headers: auth,
    });
    const existing = await list.json();
    if (existing[0]) {
        await fetch(`${base}/admin/realms/${realm}/clients/${existing[0].id}`, {
            method: 'PUT',
            headers: auth,
            body: JSON.stringify({
                ...existing[0],
                ...definition,
                id: existing[0].id,
            }),
        });
        const secretResponse = await fetch(`${base}/admin/realms/${realm}/clients/${existing[0].id}/client-secret`, {
            headers: auth,
        });
        const secret = (await secretResponse.json()).value;
        return secret;
    }
    const created = await fetch(`${base}/admin/realms/${realm}/clients`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify(definition),
    });
    if (!created.ok && created.status !== 201) {
        console.error(`Failed to create ${definition.clientId}`, created.status, await created.text());
        process.exit(1);
    }
    const located = await fetch(`${base}/admin/realms/${realm}/clients?clientId=${encodeURIComponent(definition.clientId)}`, {
        headers: auth,
    }).then((response) => response.json());
    const secret = await fetch(`${base}/admin/realms/${realm}/clients/${located[0].id}/client-secret`, {
        headers: auth,
    }).then((response) => response.json());
    return secret.value;
}

const adminSecret = await ensureClient({
    clientId: 'adohi-vendure-admin',
    name: 'Adohi Vendure Admin',
    protocol: 'openid-connect',
    publicClient: false,
    standardFlowEnabled: true,
    implicitFlowEnabled: false,
    directAccessGrantsEnabled: false,
    serviceAccountsEnabled: false,
    redirectUris: [
        'https://vendureback.emma.benuel.dedyn.io/dashboard/keycloak-callback',
        'http://127.0.0.1:5173/dashboard/keycloak-callback',
        'http://localhost:5173/dashboard/keycloak-callback',
    ],
    webOrigins: [
        'https://vendureback.emma.benuel.dedyn.io',
        'http://127.0.0.1:5173',
        'http://localhost:5173',
    ],
    defaultClientScopes: ['openid', 'profile', 'email'],
    optionalClientScopes: [],
});

const shopSecret = await ensureClient({
    clientId: 'adohi-vendure-shop',
    name: 'Adohi Vendure Shop',
    protocol: 'openid-connect',
    publicClient: false,
    standardFlowEnabled: true,
    implicitFlowEnabled: false,
    directAccessGrantsEnabled: false,
    serviceAccountsEnabled: false,
    redirectUris: [
        'https://vendurefront.emma.benuel.dedyn.io/auth/callback',
        'http://localhost:3001/auth/callback',
        'http://127.0.0.1:3001/auth/callback',
    ],
    webOrigins: [
        'https://vendurefront.emma.benuel.dedyn.io',
        'http://localhost:3001',
        'http://127.0.0.1:3001',
    ],
    defaultClientScopes: ['openid', 'profile', 'email'],
    optionalClientScopes: [],
});

upsertEnv(serverEnv, {
    KEYCLOAK_ADMIN_CLIENT_SECRET: adminSecret,
    KEYCLOAK_SHOP_CLIENT_SECRET: shopSecret,
});

void appendFileSync;
console.log('Keycloak clients adohi-vendure-admin and adohi-vendure-shop are present.');
console.log('Client secrets were written to vendure/apps/server/.env only.');
