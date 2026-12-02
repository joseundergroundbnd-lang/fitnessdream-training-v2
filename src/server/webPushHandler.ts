import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as webpushModule from 'web-push';
import { isAllowedPushEndpoint, sanitizePushUrlPath } from '../utils/webPushValidation.js';

interface FirebasePublicConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface FirestoreStringField {
  stringValue?: string;
}

interface FirestoreDocResponse {
  name?: string;
  fields?: Record<string, FirestoreStringField | undefined>;
}

interface FirestoreListResponse {
  documents?: FirestoreDocResponse[];
}

interface FirestoreRunQueryEntry {
  document?: FirestoreDocResponse;
}

export interface SendPushRequestBody {
  targetType?: 'member' | 'staff' | 'all-members';
  targetMemberId?: string;
  title?: string;
  body?: string;
  url?: string;
  icon?: string;
  tag?: string;
  badgeCount?: number;
}

export interface SendPushResult {
  status: number;
  payload: {
    ok: boolean;
    configured?: boolean;
    sent?: number;
    failed?: number;
    totalTargets?: number;
    error?: string;
  };
}

interface VerifiedFirebaseCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface StoredPushSub {
  docName: string;
  uid: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;

let cachedFirebaseConfig: FirebasePublicConfig | null = null;

function loadFirebasePublicConfig(): FirebasePublicConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;

  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const envApiKey = (process.env.FIREBASE_WEB_API_KEY || '').trim();
  const envDbId = (process.env.FIREBASE_DATABASE_ID || '').trim();
  if (envProjectId && envApiKey) {
    cachedFirebaseConfig = {
      projectId: envProjectId,
      apiKey: envApiKey,
      firestoreDatabaseId: envDbId || '(default)',
    };
    return cachedFirebaseConfig;
  }

  try {
    const req = createRequire(import.meta.url);
    const staticCfg = req('../../firebase-applet-config.json') as
      | Partial<FirebasePublicConfig>
      | undefined;
    if (staticCfg?.projectId && staticCfg?.apiKey) {
      cachedFirebaseConfig = {
        projectId: staticCfg.projectId,
        apiKey: staticCfg.apiKey,
        firestoreDatabaseId: staticCfg.firestoreDatabaseId || '(default)',
      };
      return cachedFirebaseConfig;
    }
  } catch {
    // Fallback to fs lookup below
  }

  const candidatePaths: string[] = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    candidatePaths.push(path.resolve(here, '../../firebase-applet-config.json'));
  } catch {
    // Ignore import.meta.url resolution issues
  }

  for (const filePath of candidatePaths) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<FirebasePublicConfig>;
        if (parsed.projectId && parsed.apiKey) {
          cachedFirebaseConfig = {
            projectId: parsed.projectId,
            apiKey: parsed.apiKey,
            firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
          };
          return cachedFirebaseConfig;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  cachedFirebaseConfig = {
    projectId: '',
    apiKey: '',
    firestoreDatabaseId: '(default)',
  };
  return cachedFirebaseConfig;
}

function getWebPushClient(): typeof webpushModule {
  const maybeDefault = (webpushModule as unknown as { default?: typeof webpushModule }).default;
  return maybeDefault && typeof maybeDefault.sendNotification === 'function'
    ? maybeDefault
    : webpushModule;
}

export function getPublicPushConfig(): { configured: boolean; publicKey: string | null } {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (!publicKey || !privateKey) {
    return { configured: false, publicKey: null };
  }
  return { configured: true, publicKey };
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseCaller | null> {
  const { apiKey } = loadFirebasePublicConfig();
  if (!apiKey || !idToken || idToken.length > 4096) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function getFirestoreBaseUrl(): string {
  const { projectId, firestoreDatabaseId } = loadFirebasePublicConfig();
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

function parsePushSubDoc(doc: FirestoreDocResponse): StoredPushSub | null {
  const fields = doc.fields;
  if (!fields || !doc.name) return null;
  const uid = fields.uid?.stringValue?.trim() || '';
  const endpoint = fields.endpoint?.stringValue?.trim() || '';
  const p256dh = fields.p256dh?.stringValue?.trim() || '';
  const auth = fields.auth?.stringValue?.trim() || '';

  if (!uid || !endpoint || !p256dh || !auth) return null;
  if (!isAllowedPushEndpoint(endpoint)) return null;

  return { docName: doc.name, uid, endpoint, p256dh, auth };
}

/**
 * Runs a Firestore REST structured query with an explicit equality filter so
 * hardened `allow list` rules (e.g. `existing().role == 'staff'` or `existing().uid == request.auth.uid`)
 * evaluate cleanly instead of returning HTTP 403 on unfiltered listDocuments requests.
 */
async function queryFirestorePushSubCollection(params: {
  parentRelativePath?: string;
  collectionId: string;
  filterField: string;
  filterValue: string;
  idToken: string;
}): Promise<{ status: number; subs: StoredPushSub[] }> {
  const baseUrl = getFirestoreBaseUrl();
  const parentUrl = params.parentRelativePath
    ? `${baseUrl}/${params.parentRelativePath}`
    : baseUrl;

  const res = await fetch(`${parentUrl}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.idToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: params.collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: params.filterField },
            op: 'EQUAL',
            value: { stringValue: params.filterValue },
          },
        },
        limit: 50,
      },
    }),
  });

  if (res.status === 404) {
    return { status: 200, subs: [] };
  }
  if (!res.ok) {
    return { status: res.status, subs: [] };
  }

  const rows = (await res.json()) as FirestoreRunQueryEntry[];
  const subs = (Array.isArray(rows) ? rows : [])
    .map((entry) => (entry.document ? parsePushSubDoc(entry.document) : null))
    .filter((item): item is StoredPushSub => item !== null);
  return { status: 200, subs };
}

async function fetchAllMemberPushSubscriptions(
  idToken: string
): Promise<{ status: number; subs: StoredPushSub[] }> {
  const membersUrl = `${getFirestoreBaseUrl()}/members?pageSize=100`;
  const res = await fetch(membersUrl, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    return { status: res.status, subs: [] };
  }
  const data = (await res.json()) as FirestoreListResponse;
  const memberIds = (data.documents || [])
    .map((d) => d.name?.split('/').pop() || '')
    .filter((id) => VALID_ID_REGEX.test(id));

  const collected: StoredPushSub[] = [];
  const batchSize = 10;
  for (let i = 0; i < memberIds.length; i += batchSize) {
    const slice = memberIds.slice(i, i + batchSize);
    const results = await Promise.all(
      slice.map((memberId) =>
        queryFirestorePushSubCollection({
          parentRelativePath: `members/${encodeURIComponent(memberId)}`,
          collectionId: 'pushSubscriptions',
          filterField: 'uid',
          filterValue: memberId,
          idToken,
        })
      )
    );
    for (const r of results) {
      collected.push(...r.subs);
    }
  }
  return { status: 200, subs: collected };
}

function sanitizeLocalIconPath(rawIcon: string | undefined): string {
  if (!rawIcon || typeof rawIcon !== 'string') return '/icon-pedestal-192.png';
  const trimmed = rawIcon.trim();
  if (/^\/icon-[a-z0-9\-]+\.png$/i.test(trimmed)) {
    return trimmed;
  }
  return '/icon-pedestal-192.png';
}

export async function handleSendPushRequest(params: {
  authHeader: string | undefined;
  body: SendPushRequestBody | undefined;
}): Promise<SendPushResult> {
  const rawAuth = params.authHeader || '';
  const idToken = rawAuth.startsWith('Bearer ') ? rawAuth.slice(7).trim() : '';
  if (!idToken) {
    return { status: 401, payload: { ok: false, error: 'Missing Authorization Bearer token.' } };
  }

  const caller = await verifyFirebaseIdToken(idToken);
  if (!caller) {
    return { status: 401, payload: { ok: false, error: 'Invalid or expired Firebase ID token.' } };
  }
  if (!caller.emailVerified) {
    return { status: 403, payload: { ok: false, error: 'Verified Google email required.' } };
  }

  const vapidPublicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const vapidPrivateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const vapidSubject = (process.env.VAPID_SUBJECT || 'mailto:fitnessdreamsbenidorm@gmail.com').trim();

  if (!vapidPublicKey || !vapidPrivateKey) {
    return {
      status: 200,
      payload: {
        ok: false,
        configured: false,
        sent: 0,
        error: 'VAPID_NOT_CONFIGURED',
      },
    };
  }

  const body = params.body || {};
  const targetType = body.targetType;
  if (targetType !== 'member' && targetType !== 'staff' && targetType !== 'all-members') {
    return { status: 400, payload: { ok: false, error: 'Invalid targetType.' } };
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
  const messageBody = typeof body.body === 'string' ? body.body.trim().slice(0, 240) : '';
  if (!title || !messageBody) {
    return { status: 400, payload: { ok: false, error: 'title and body are required.' } };
  }

  const safeUrl = sanitizePushUrlPath(body.url);
  const safeIcon = sanitizeLocalIconPath(body.icon);
  const safeTag =
    typeof body.tag === 'string' && body.tag.trim()
      ? body.tag.trim().slice(0, 80)
      : `fd-push-${Date.now()}`;
  const badgeCount = Math.max(1, Math.min(99, Number(body.badgeCount ?? 1) || 1));

  let fetched: { status: number; subs: StoredPushSub[] };

  if (targetType === 'member') {
    const targetMemberId = typeof body.targetMemberId === 'string' ? body.targetMemberId.trim() : '';
    if (!VALID_ID_REGEX.test(targetMemberId)) {
      return { status: 400, payload: { ok: false, error: 'Valid targetMemberId is required.' } };
    }
    fetched = await queryFirestorePushSubCollection({
      parentRelativePath: `members/${encodeURIComponent(targetMemberId)}`,
      collectionId: 'pushSubscriptions',
      filterField: 'uid',
      filterValue: targetMemberId,
      idToken,
    });
  } else if (targetType === 'staff') {
    fetched = await queryFirestorePushSubCollection({
      collectionId: 'staffPushSubscriptions',
      filterField: 'role',
      filterValue: 'staff',
      idToken,
    });
  } else {
    fetched = await fetchAllMemberPushSubscriptions(idToken);
  }

  if (fetched.status === 401 || fetched.status === 403) {
    return { status: 403, payload: { ok: false, error: 'Not authorized to push to this target.' } };
  }

  // Deduplicate by endpoint and avoid echoing back to the sender on club-wide broadcasts
  const deduped = new Map<string, StoredPushSub>();
  for (const sub of fetched.subs) {
    if (targetType === 'all-members' && sub.uid === caller.uid) continue;
    if (!deduped.has(sub.endpoint)) {
      deduped.set(sub.endpoint, sub);
    }
  }

  const targets = Array.from(deduped.values());
  if (targets.length === 0) {
    return {
      status: 200,
      payload: { ok: true, configured: true, sent: 0, failed: 0, totalTargets: 0 },
    };
  }

  const webpush = getWebPushClient();
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const notificationJson = JSON.stringify({
    title,
    body: messageBody,
    url: safeUrl,
    icon: safeIcon,
    tag: safeTag,
    badgeCount,
  });

  let sent = 0;
  let failed = 0;

  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          notificationJson,
          { TTL: 60 * 60 * 12, urgency: 'high' }
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          void fetch(`https://firestore.googleapis.com/v1/${sub.docName}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${idToken}` },
          }).catch(() => {});
        }
      }
    })
  );

  return {
    status: 200,
    payload: {
      ok: true,
      configured: true,
      sent,
      failed,
      totalTargets: targets.length,
    },
  };
}
