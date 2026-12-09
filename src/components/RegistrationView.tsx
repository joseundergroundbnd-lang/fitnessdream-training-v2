import React from 'react';
import { Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { MemberEmailLink, MemberPrivacyConsents, MemberProfile } from '../types/gym';
import { BrandLogo } from './BrandLogo';

interface RegistrationViewProps {
  initialProfile?: MemberProfile;
  authUser?: User | null;
  authReady?: boolean;
  isSigningIn?: boolean;
  authError?: string | null;
  authNeedsBrowserHelp?: boolean;
  receptionEmailLink?: MemberEmailLink | null;
  checkingReceptionLink?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  onCompleteRegistration?: (data: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
    receptionEmailLink?: MemberEmailLink | null;
    privacyConsents: MemberPrivacyConsents;
  }) => void | Promise<void>;
  onQuickDemoEnter?: () => void;
}

const GoogleMark: React.FC = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45c-.28 1.49-1.12 2.75-2.38 3.6v2.99h3.85c2.25-2.07 3.57-5.13 3.57-8.62z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.99c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.25 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.25 14.28A7.22 7.22 0 0 1 4.87 12c0-.79.14-1.56.38-2.28V6.64H1.27A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l3.98-3.08z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.7 1.27 6.64l3.98 3.08c.95-2.85 3.61-4.97 6.75-4.97z"
    />
  </svg>
);

export const RegistrationView: React.FC<RegistrationViewProps> = ({
  authUser,
  authReady = true,
  isSigningIn = false,
  authError = null,
  checkingReceptionLink = false,
  onSignInGoogle,
}) => {
  const isBusy = !authReady || isSigningIn || checkingReceptionLink || Boolean(authUser && !authError);

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F1F5F9] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-2xl bg-[#0D121B] border border-white/10 p-7 sm:p-9 shadow-2xl space-y-7 text-center">
        <div className="flex flex-col items-center space-y-3">
          <BrandLogo variant="lockup" className="h-20 sm:h-24 w-auto" />
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#33C1FF]">
              App de Socios · Benidorm
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Accede a tu cuenta
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Entra directamente con tu Gmail para ver tu pase QR, tus tickets y tus rutinas.
            </p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-950/60 border border-rose-500/45 px-4 py-3 text-xs text-rose-100 leading-relaxed text-left"
          >
            {authError}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={isBusy || !onSignInGoogle}
            onClick={() => {
              if (onSignInGoogle) void onSignInGoogle();
            }}
            className="w-full min-h-[54px] px-5 rounded-xl bg-white hover:bg-slate-100 active:scale-[0.99] disabled:opacity-70 text-[#04070D] text-base font-bold flex items-center justify-center gap-3 shadow-lg transition-all cursor-pointer"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#04070D]" />
                <span>
                  {!authReady
                    ? 'Comprobando sesión...'
                    : authUser
                      ? 'Entrando en la app...'
                      : 'Abriendo Google...'}
                </span>
              </>
            ) : (
              <>
                <GoogleMark />
                <span>Acceder con Google</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
