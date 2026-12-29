import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth, googleProvider, FOUNDER_EMAIL } from '../lib/firebase.ts';
import {
  loadMyAdminRequest,
  submitAdminRequest,
  upsertUserProfileOnSignIn,
  verifyOrBootstrapAdmin,
} from '../lib/firestoreSync.ts';
import { ETHIOPIAN_LANGUAGES, INTERNATIONAL_LANGUAGES } from '../data/languages.ts';
import type { AdminRequestRecord } from '../types.ts';
import { GirmaicEmblem, TibebBand } from './TibebMotif.tsx';

export type AuthPortal = 'user' | 'admin';
export type AuthMode = 'signin' | 'signup';

interface AuthModalProps {
  isOpen: boolean;
  initialPortal: AuthPortal;
  initialMode?: AuthMode;
  languageCode: string;
  track: string;
  simpleMode: boolean;
  localSessionCount: number;
  currentUser: User | null;
  isAdmin: boolean;
  onClose: () => void;
  onAuthSuccess: (payload: { user: User; isAdmin: boolean; portal: AuthPortal }) => void;
  onLanguageChange: (code: string) => void;
}

export function AuthModal({
  isOpen,
  initialPortal,
  initialMode = 'signin',
  languageCode,
  track,
  simpleMode,
  localSessionCount,
  currentUser,
  isAdmin,
  onClose,
  onAuthSuccess,
  onLanguageChange,
}: AuthModalProps) {
  const [portal, setPortal] = useState<AuthPortal>(initialPortal);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [country, setCountry] = useState('Ethiopia');
  const [organization, setOrganization] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [existingReq, setExistingReq] = useState<AdminRequestRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPortal(initialPortal);
      setMode(initialMode);
      setError(null);
      setSuccessMsg(null);
      if (currentUser && initialPortal === 'admin' && !isAdmin) {
        void loadMyAdminRequest(currentUser.uid).then(setExistingReq);
      } else {
        setExistingReq(null);
      }
    }
  }, [isOpen, initialPortal, initialMode, currentUser, isAdmin]);

  if (!isOpen) return null;

  const formatAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (/popup-closed-by-user/i.test(msg)) return 'Sign-in window was closed before completing. Please try again.';
    if (/popup-blocked/i.test(msg)) return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    if (/network-request-failed/i.test(msg)) return 'You appear to be offline. Connect to the internet to sign in with Google, or keep practicing offline.';
    if (/unauthorized-domain/i.test(msg)) return 'This domain is not yet authorized in Firebase Authentication settings.';
    return msg;
  };

  const handleUserGoogleAuth = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      await upsertUserProfileOnSignIn(user, {
        preferredLanguage: languageCode,
        preferredTrack: track,
        simpleMode,
        country: mode === 'signup' ? country.trim() : undefined,
        localSessionCount,
      });
      const adminStatus = await verifyOrBootstrapAdmin(user);
      setSuccessMsg(
        mode === 'signup'
          ? 'Welcome to GIRMAIC CADENCE! Your learner profile is ready and synced.'
          : 'Signed in successfully. Your dashboard and history are synced.'
      );
      onAuthSuccess({ user, isAdmin: adminStatus, portal: 'user' });
      window.setTimeout(onClose, 500);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      await upsertUserProfileOnSignIn(user, {
        preferredLanguage: languageCode,
        preferredTrack: track,
        simpleMode,
        localSessionCount,
      });
      const adminStatus = await verifyOrBootstrapAdmin(user);
      if (!adminStatus) {
        const req = await loadMyAdminRequest(user.uid);
        setExistingReq(req);
        if (req?.status === 'pending') {
          setError('Your Admin access request is still pending review by the founder or an administrator. You can use the Learner Dashboard in the meantime.');
        } else {
          setError('This Google account does not have Administrator access yet. Switch to "Admin Sign Up" to request access, or sign in via the Learner Account tab.');
        }
        return;
      }
      setSuccessMsg('Administrator identity verified. Opening Admin Console…');
      onAuthSuccess({ user, isAdmin: true, portal: 'admin' });
      window.setTimeout(onClose, 450);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAdminGoogleSignUpRequest = async () => {
    if (!organization.trim() || reason.trim().length < 8) {
      setError('Please enter your organization/team and a brief reason (at least 8 characters) to request Admin access.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      await upsertUserProfileOnSignIn(user, {
        preferredLanguage: languageCode,
        preferredTrack: track,
        simpleMode,
        localSessionCount,
      });
      const alreadyAdmin = await verifyOrBootstrapAdmin(user);
      if (alreadyAdmin) {
        setSuccessMsg('This account is already a verified Administrator. Opening Admin Console…');
        onAuthSuccess({ user, isAdmin: true, portal: 'admin' });
        window.setTimeout(onClose, 450);
        return;
      }
      const submitted = await submitAdminRequest(user, organization.trim(), reason.trim());
      setExistingReq(submitted);
      setSuccessMsg(
        `Request submitted for ${user.email}. The founder (${FOUNDER_EMAIL}) or an existing admin can approve your access inside the Admin Console.`
      );
      onAuthSuccess({ user, isAdmin: false, portal: 'user' });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in and sign up"
    >
      <div className="relative w-full max-w-md rounded-xl border border-line-strong bg-[#FFFDF8] overflow-hidden shadow-2xl">
        <TibebBand height={10} />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4 bg-[#FAF6EE]">
          <div className="flex items-center gap-3 min-w-0">
            <GirmaicEmblem className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-ink leading-tight">
                {portal === 'admin' ? 'Admin Portal' : 'Learner Account'}
              </h2>
              <p className="text-xs text-ink-muted">
                Secure Google authentication · GIRMAIC CADENCE
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="rounded p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Distinct Portal Switcher: Learner vs Admin */}
        <div className="grid grid-cols-2 border-b border-line bg-[#FAF6EE]/60">
          <button
            type="button"
            onClick={() => {
              setPortal('user');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer transition-colors border-b-2 ${
              portal === 'user'
                ? 'border-accent text-accent bg-[#FFFDF8]'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>User Sign In / Up</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPortal('admin');
              setError(null);
              setSuccessMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer transition-colors border-b-2 ${
              portal === 'admin'
                ? 'border-clay text-clay bg-[#FFFDF8]'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Sign In / Up</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Sign In / Sign Up Mode Toggle */}
          <div className="inline-flex w-full rounded-md bg-surface-subtle p-1 border border-line">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`flex-1 rounded py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'signin'
                  ? 'bg-[#FFFDF8] text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {portal === 'admin' ? 'Admin Sign In' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 rounded py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'signup'
                  ? 'bg-[#FFFDF8] text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {portal === 'admin' ? 'Admin Sign Up (Request)' : 'Sign Up'}
            </button>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-md border border-clay/35 bg-clay-soft p-3 text-xs text-clay leading-relaxed">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div role="status" className="flex items-start gap-2.5 rounded-md border border-accent/35 bg-accent-soft p-3 text-xs text-accent leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {portal === 'user' ? (
            <div className="space-y-4">
              <p className="text-sm text-ink-secondary leading-relaxed">
                {mode === 'signup'
                  ? 'Create your free global learner account with Google to sync interview progress across phones, tablets, and computers.'
                  : 'Sign in with Google to access your personal Dashboard, synced history, and saved preferences.'}
              </p>

              {mode === 'signup' && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="auth-lang" className="block text-xs font-medium text-ink-secondary mb-1">
                      Preferred language
                    </label>
                    <select
                      id="auth-lang"
                      value={languageCode}
                      onChange={(e) => onLanguageChange(e.target.value)}
                      className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <optgroup label="Ethiopian Languages">
                        {ETHIOPIAN_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.name} — {l.nativeName}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="International Languages">
                        {INTERNATIONAL_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.name} — {l.nativeName}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-country" className="block text-xs font-medium text-ink-secondary mb-1">
                      Country / region (optional)
                    </label>
                    <input
                      id="auth-country"
                      type="text"
                      maxLength={80}
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. Ethiopia"
                      className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleUserGoogleAuth()}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-md bg-accent px-4 py-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer transition-colors"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <GoogleIcon />
                )}
                <span>{mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {mode === 'signin' ? (
                <>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    Authorized administrators and the founder account can sign in with Google to manage community learning tips, learners, and admin approvals.
                  </p>
                  {existingReq?.status === 'pending' && (
                    <div className="rounded-md border border-gold/45 bg-gold-soft px-3 py-2 text-xs text-ink">
                      Pending request on file for <strong>{existingReq.email}</strong> ({existingReq.organization}).
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleAdminGoogleSignIn()}
                    className="w-full inline-flex items-center justify-center gap-2.5 rounded-md bg-clay px-4 py-3 text-sm font-semibold text-white hover:bg-[#742219] disabled:opacity-60 cursor-pointer transition-colors"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GoogleIcon />
                    )}
                    <span>Admin Sign In with Google</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    For security, new administrator accounts require approval. Sign up below with Google to submit a verified request.
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="admin-org" className="block text-xs font-medium text-ink-secondary mb-1">
                        Organization or role title
                      </label>
                      <input
                        id="admin-org"
                        type="text"
                        maxLength={120}
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="e.g. Dire Dawa Youth Hub / Community Educator"
                        className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-clay focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-reason" className="block text-xs font-medium text-ink-secondary mb-1">
                        How will you support the community?
                      </label>
                      <textarea
                        id="admin-reason"
                        rows={3}
                        maxLength={600}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Briefly describe the educational or community resources you want to manage…"
                        className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-clay focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleAdminGoogleSignUpRequest()}
                    className="w-full inline-flex items-center justify-center gap-2.5 rounded-md bg-clay px-4 py-3 text-sm font-semibold text-white hover:bg-[#742219] disabled:opacity-60 cursor-pointer transition-colors"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GoogleIcon />
                    )}
                    <span>Request Admin Access with Google</span>
                  </button>
                </>
              )}
            </div>
          )}

          {currentUser && (
            <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-ink-muted">
              <span className="truncate">Signed in as {currentUser.email}</span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="font-semibold text-clay hover:underline cursor-pointer shrink-0 ml-2"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
        <TibebBand height={8} />
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 rounded-full bg-white p-0.5" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
      <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"/>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"/>
    </svg>
  );
}
