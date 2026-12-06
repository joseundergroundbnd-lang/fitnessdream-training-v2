import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserPopupRedirectResolver,
  getAuth,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  BOOTSTRAPPED_OWNER_EMAIL,
  OFFICIAL_GYM_EMAIL,
  isBootstrappedAdminEmail,
} from './utils/staffAuth';

export { BOOTSTRAPPED_ADMIN_EMAILS, BOOTSTRAPPED_OWNER_EMAIL, OFFICIAL_GYM_EMAIL };

const useSameOriginAuthProxy =
  typeof window !== 'undefined' &&
  import.meta.env.VITE_SAME_ORIGIN_AUTH === 'true' &&
  window.location.protocol === 'https:';

const resolvedFirebaseConfig = useSameOriginAuthProxy
  ? {
      ...firebaseConfig,
      authDomain: window.location.host,
    }
  : firebaseConfig;

const app = initializeApp(resolvedFirebaseConfig);
const configuredDatabaseId = (
  firebaseConfig as { firestoreDatabaseId?: string }
).firestoreDatabaseId;
const configuredOAuthClientId = (
  firebaseConfig as { oAuthClientId?: string }
).oAuthClientId;

export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  configuredDatabaseId || '(default)'
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  return isBootstrappedAdminEmail(email);
}

interface GoogleIdentityCredentialResponse {
  credential?: string;
}

interface GoogleAccountsIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleIdentityCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
    login_hint?: string;
  }) => void;
  prompt: () => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsIdApi;
      };
    };
  }
}

export async function signInWithGoogleIdToken(idToken: string): Promise<User> {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

/**
 * Progressive enhancement: launches Google Identity Services (FedCM One-Tap) using the
 * project's OAuth client ID and exchanges the ID token via signInWithCredential().
 * Completely bypasses *.firebaseapp.com/__/auth/handler and sessionStorage partitioning.
 * Safe no-op if GIS is unavailable or if the current origin is not allowlisted for GIS.
 */
export function startGoogleFedCmOneTap(options: {
  onUser: (user: User) => void | Promise<void>;
  loginHintEmail?: string;
}): () => void {
  if (typeof window === 'undefined' || !configuredOAuthClientId) {
    return () => {};
  }

  let cancelled = false;
  let attempts = 0;
  let timerId: number | null = null;

  const tryInitialize = () => {
    if (cancelled || auth.currentUser) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) {
      attempts += 1;
      if (attempts <= 6) {
        timerId = window.setTimeout(tryInitialize, 450);
      }
      return;
    }

    try {
      gsi.initialize({
        client_id: configuredOAuthClientId,
        auto_select: false,
        cancel_on_tap_outside: false,
        use_fedcm_for_prompt: true,
        ...(options.loginHintEmail
          ? { login_hint: options.loginHintEmail.trim().toLowerCase() }
          : {}),
        callback: (response) => {
          if (cancelled || !response?.credential) return;
          void signInWithGoogleIdToken(response.credential)
            .then((user) => {
              if (!cancelled) {
                return options.onUser(user);
              }
            })
            .catch(() => {
              // Silent fallback: user can still tap the manual Google / Chrome login button.
            });
        },
      });
      gsi.prompt();
    } catch {
      // Non-blocking: ignore GIS initialization errors on non-allowlisted origins.
    }
  };

  tryInitialize();

  return () => {
    cancelled = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    try {
      window.google?.accounts?.id?.cancel();
    } catch {
      // Ignore cleanup errors
    }
  };
}

export async function signInWithGoogleAccount(loginHintEmail?: string): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters(
    loginHintEmail
      ? { prompt: 'select_account', login_hint: loginHintEmail.trim().toLowerCase() }
      : { prompt: 'select_account' }
  );
  // Always use signInWithPopup with explicit popup resolver.
  // Never fall back to cross-origin signInWithRedirect(*.firebaseapp.com), which fails with
  // "Unable to process request due to missing initial state" in storage-partitioned mobile browsers
  // and WhatsApp/QR Custom Tabs.
  const result = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  return result.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

/**
 * Mandatory startup connection check to detect misconfiguration or offline state early.
 */
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
