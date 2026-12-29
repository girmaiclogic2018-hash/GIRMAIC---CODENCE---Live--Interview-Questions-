import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  approveAdminRequest,
  createCommunityResource,
  deleteCommunityResource,
  loadAdminDashboardData,
  rejectAdminRequest,
  toggleCommunityResourcePublished,
} from '../lib/firestoreSync.ts';
import type {
  AdminRecord,
  AdminRequestRecord,
  CloudSessionRecord,
  CommunityResourceRecord,
  UserProfileRecord,
} from '../types.ts';
import { getInterviewTypeById } from '../data/interviewTypes.ts';
import { ETHIOPIAN_LANGUAGES, INTERNATIONAL_LANGUAGES } from '../data/languages.ts';
import { TibebBand } from './TibebMotif.tsx';

interface AdminDashboardViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  onOpenAdminSignIn: () => void;
  onResourcesUpdated: () => void;
}

type AdminTab = 'overview' | 'requests' | 'resources';

export function AdminDashboardView({
  currentUser,
  isAdmin,
  onOpenAdminSignIn,
  onResourcesUpdated,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [sessions, setSessions] = useState<CloudSessionRecord[]>([]);
  const [requests, setRequests] = useState<AdminRequestRecord[]>([]);
  const [resources, setResources] = useState<CommunityResourceRecord[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);

  // New Community Tip Form
  const [tipTitle, setTipTitle] = useState('');
  const [tipCategory, setTipCategory] = useState('Jobs & Youth');
  const [tipLang, setTipLang] = useState('en');
  const [tipSummary, setTipSummary] = useState('');
  const [tipSpoken, setTipSpoken] = useState('');
  const [savingTip, setSavingTip] = useState(false);

  const refreshData = useCallback(async () => {
    if (!currentUser || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await loadAdminDashboardData();
      setUsers(data.users);
      setSessions(data.sessions);
      setRequests(data.requests);
      setResources(data.resources);
      setAdmins(data.admins);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, isAdmin]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  if (!currentUser || !isAdmin) {
    return (
      <div className="mx-auto max-w-[700px] px-6 py-16 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-clay-soft text-clay">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-3xl font-bold text-ink">Administrator Console</h1>
        <p className="text-sm text-ink-secondary max-w-[52ch] mx-auto leading-relaxed">
          This area is strictly reserved for verified administrators and the GIRMAIC CADENCE founder account to manage community wisdom resources, learners, and admin access requests.
        </p>
        <button
          type="button"
          onClick={onOpenAdminSignIn}
          className="inline-flex items-center gap-2 rounded-md bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#742219] cursor-pointer transition-colors"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>Admin Sign In / Request Access</span>
        </button>
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const handleApprove = async (req: AdminRequestRecord) => {
    setError(null);
    try {
      await approveAdminRequest(req);
      setNotice(`Approved ${req.displayName} (${req.email}) as Administrator.`);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve request.');
    }
  };

  const handleReject = async (req: AdminRequestRecord) => {
    setError(null);
    try {
      await rejectAdminRequest(req.uid);
      setNotice(`Rejected request from ${req.email}.`);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject request.');
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipTitle.trim() || tipSummary.trim().length < 5) {
      setError('Please enter a clear title and helpful summary for the community.');
      return;
    }
    setSavingTip(true);
    setError(null);
    try {
      await createCommunityResource(currentUser, {
        title: tipTitle.trim(),
        category: tipCategory,
        languageCode: tipLang,
        summary: tipSummary.trim(),
        spokenTip: (tipSpoken.trim() || tipSummary.trim()).slice(0, 390),
        published: true,
      });
      setTipTitle('');
      setTipSummary('');
      setTipSpoken('');
      setNotice('Published new community guidance tip worldwide.');
      await refreshData();
      onResourcesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish community tip.');
    } finally {
      setSavingTip(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-8 lg:px-8 space-y-8">
      <div className="rounded-xl border border-line-strong habesha-panel overflow-hidden shadow-xs">
        <TibebBand height={10} />
        <div className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-clay uppercase tracking-wide">
              Verified Administrator Console
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-ink">
              GIRMAIC CADENCE Operations
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              Signed in as {currentUser.displayName || currentUser.email} ({currentUser.email})
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshData()}
            className="inline-flex items-center gap-2 rounded-md border border-line-strong bg-[#FFFDF8] px-4 py-2 text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh data</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-clay/35 bg-clay-soft px-4 py-3 text-sm text-clay">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-md border border-accent/35 bg-accent-soft px-4 py-3 text-sm text-accent">
          {notice}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-6 border-y border-line py-6 lg:grid-cols-4">
        <div>
          <p className="text-xs text-ink-muted">Registered learners</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-ink tabular-nums">{users.length}</p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Cloud sessions</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-accent tabular-nums">{sessions.length}</p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Pending admin requests</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-clay tabular-nums">{pendingRequests.length}</p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">Community tips</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-ink tabular-nums">{resources.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {([
          { id: 'overview', label: 'Overview & Learners' },
          { id: 'requests', label: `Admin Requests (${pendingRequests.length})` },
          { id: 'resources', label: 'Community Tips Manager' },
        ] as Array<{ id: AdminTab; label: string }>).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-accent text-white'
                : 'border border-line bg-[#FFFDF8] text-ink-secondary hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && users.length === 0 ? (
        <div className="flex items-center justify-center py-12 text-sm text-ink-muted gap-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading live database records…</span>
        </div>
      ) : null}

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Recent cloud interviews</h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-ink-muted py-4">No cloud-synced sessions yet.</p>
            ) : (
              <div className="divide-y divide-line border-y border-line">
                {sessions.slice(0, 12).map((s) => (
                  <div key={s.sessionId} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate">{s.role}</p>
                      <p className="text-xs text-ink-muted truncate">
                        {s.ownerName} · {getInterviewTypeById(s.track).shortLabel} · {s.languageName}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-accent shrink-0 tabular-nums">
                      {s.clarityScore}/5 · {s.averageWpm} wpm
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Learners & Verified Admins</h2>
            <div className="divide-y divide-line border-y border-line">
              {users.slice(0, 12).map((u) => (
                <div key={u.uid} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-ink truncate">{u.displayName}</p>
                    <p className="text-xs text-ink-muted truncate">
                      {u.email}{u.country ? ` · ${u.country}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-ink-secondary shrink-0">
                    {u.preferredLanguage.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
            {admins.length > 0 && (
              <p className="pt-2 text-xs text-ink-muted">
                Active admins: {admins.map((a) => `${a.displayName} (${a.email})`).join(', ')}
              </p>
            )}
          </section>
        </div>
      )}

      {tab === 'requests' && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">Admin Sign-Up Requests</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-ink-muted py-4">No administrator requests have been submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.uid}
                  className="rounded-lg border border-line-strong bg-[#FFFDF8] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink text-sm">{req.displayName}</span>
                      <span className="text-xs text-ink-muted">({req.email})</span>
                      <span className={`text-[11px] font-semibold uppercase tracking-wide ${
                        req.status === 'approved' ? 'text-accent' : req.status === 'rejected' ? 'text-clay' : 'text-gold'
                      }`}>
                        {req.status}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-ink-secondary">{req.organization}</p>
                    <p className="text-xs text-ink-muted leading-relaxed">{req.reason}</p>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleApprove(req)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReject(req)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-clay/35 bg-clay-soft px-3 py-1.5 text-xs font-semibold text-clay hover:bg-clay hover:text-white cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'resources' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleCreateResource(e)}
            className="lg:col-span-5 rounded-xl border border-line-strong bg-[#FFFDF8] p-5 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-semibold text-ink">Publish global community tip</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Title</label>
                <input
                  type="text"
                  maxLength={140}
                  value={tipTitle}
                  onChange={(e) => setTipTitle(e.target.value)}
                  placeholder="e.g. How to prepare for a scholarship oral exam"
                  className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Category</label>
                  <select
                    value={tipCategory}
                    onChange={(e) => setTipCategory(e.target.value)}
                    className="w-full rounded-md border border-line-strong bg-canvas px-2.5 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  >
                    <option>Jobs & Youth</option>
                    <option>Education & Skills</option>
                    <option>Visa & Travel</option>
                    <option>Health & Wellbeing</option>
                    <option>Law & Civic Rights</option>
                    <option>Family & Harmony</option>
                    <option>General Knowledge</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Language</label>
                  <select
                    value={tipLang}
                    onChange={(e) => setTipLang(e.target.value)}
                    className="w-full rounded-md border border-line-strong bg-canvas px-2.5 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  >
                    <optgroup label="Ethiopian">
                      {ETHIOPIAN_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.name}</option>
                      ))}
                    </optgroup>
                    <optgroup label="International">
                      {INTERNATIONAL_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.name}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Written guidance</label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={tipSummary}
                  onChange={(e) => setTipSummary(e.target.value)}
                  placeholder="Write clear, helpful guidance for learners…"
                  className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Spoken Read-Aloud script (optional)</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={tipSpoken}
                  onChange={(e) => setTipSpoken(e.target.value)}
                  placeholder="Short friendly version read aloud for voice-first learners…"
                  className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingTip}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              {savingTip ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
              <span>Publish tip</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-lg font-semibold text-ink">Published resources ({resources.length})</h2>
            {resources.length === 0 ? (
              <p className="text-sm text-ink-muted py-4">No custom resources published yet. Default offline tips remain active for all learners.</p>
            ) : (
              <div className="space-y-3">
                {resources.map((res) => (
                  <div key={res.resourceId} className="rounded-lg border border-line-strong bg-[#FFFDF8] p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold text-gold">{res.category} · {res.languageCode.toUpperCase()}</p>
                      <h3 className="font-display text-sm font-semibold text-ink">{res.title}</h3>
                      <p className="text-xs text-ink-secondary">{res.summary}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void toggleCommunityResourcePublished(res.resourceId, !res.published).then(() => {
                            void refreshData();
                            onResourcesUpdated();
                          });
                        }}
                        className="rounded border border-line-strong px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-accent hover:text-accent cursor-pointer"
                      >
                        {res.published ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${res.title}`}
                        onClick={() => {
                          void deleteCommunityResource(res.resourceId).then(() => {
                            void refreshData();
                            onResourcesUpdated();
                          });
                        }}
                        className="p-1 text-ink-muted hover:text-clay cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
