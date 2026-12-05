import { useEffect, useState } from 'react';
import { Bell, Check, Moon, Save, Sun, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { InspectorDrawer } from './components/InspectorDrawer';
import { TreeSwitcher } from './components/TreeSwitcher';
import { TreeCanvas } from './canvas/TreeCanvas';
import { supabase } from './services/supabaseClient';
import { useFamTreeStore } from './store/useFamTreeStore';
import type { FamPerson, FamTreeDoc, FamUser } from './types/famtree';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [user, setUser] = useState<FamUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  // Restore active Supabase session on page reload
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      const authUser = data.session?.user;
      if (!authUser) return;
      const { data: profile } = await supabase!
        .from('profiles')
        .select('username, full_name, email')
        .eq('id', authUser.id)
        .maybeSingle();

      setUser({
        id: authUser.id,
        username: profile?.username || authUser.email?.split('@')[0] || 'member',
        name: profile?.full_name || profile?.username || 'Member',
        email: profile?.email || authUser.email || '',
      });
    });
  }, []);

  const {
    trees,
    activeTree,
    syncing,
    setActiveTreeId,
    saveActiveTreeToCloud,
    createTree,
    renameTree,
    deleteTreeForever,
    upsertPerson,
    deletePerson,
    addRelative,
    buildShareLink,
    getBirthdayReminderCandidates,
    respondToBirthdayPrompt,
  } = useFamTreeStore(user);

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [birthdayQueue, setBirthdayQueue] = useState<FamPerson[]>([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const selectedPerson =
    activeTree && selectedPersonId ? activeTree.people[selectedPersonId] || null : null;

  const activeBirthdayPrompt = birthdayQueue[0] || null;

  async function handleSaveTree() {
    if (!user) {
      setAuthOpen(true);
      return;
    }

    const saved = await saveActiveTreeToCloud();
    if (!saved) return;

    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2200);

    const candidates = getBirthdayReminderCandidates();
    if (candidates.length > 0) {
      setBirthdayQueue(candidates);
    }
  }

  function handleBirthdayChoice(enable: boolean) {
    if (!activeBirthdayPrompt) return;
    respondToBirthdayPrompt(activeBirthdayPrompt.id, enable);
    setBirthdayQueue((prev) => prev.slice(1));
  }

  async function handleAuthButtonClick() {
    if (user) {
      if (supabase) await supabase.auth.signOut();
      setUser(null);
      setSelectedPersonId(null);
    } else {
      setAuthOpen(true);
    }
  }

  function handleCreateSampleLineage() {
    const people: Record<string, FamPerson> = {};
    const unions: FamTreeDoc['unions'] = {};
    const totalGenerations = 120;

    for (let gen = 0; gen < totalGenerations; gen++) {
      const id = `sample_p_${gen}`;
      const isLiving = gen >= totalGenerations - 3;
      const year = 1726 + gen * 25;

      people[id] = {
        id,
        firstName: `Ancestor ${gen + 1}`,
        lastName: 'Lineage',
        generation: gen,
        x: Math.sin(gen * 0.45) * 260,
        y: (gen - totalGenerations / 2) * 140,
        isLiving,
        birthDate: `${Math.min(year, 2025)}-05-12`,
        notifyBirthday: false,
        parentUnionId: gen > 0 ? `sample_u_${gen - 1}` : undefined,
      };

      if (gen < totalGenerations - 1) {
        unions[`sample_u_${gen}`] = {
          id: `sample_u_${gen}`,
          partner1Id: id,
          type: 'married',
        };
      }
    }

    createTree('Sample Lineage (120 Gens)');
    setTimeout(() => {
      Object.values(people).forEach((p) => upsertPerson(p));
    }, 0);
  }

  return (
    <div
      className="relative h-screen w-screen select-none"
      style={{
        backgroundImage: 'radial-gradient(var(--bg-dot-grid) 1.25px, transparent 1.25px)',
        backgroundSize: '24px 24px',
      }}
    >
      {/* Top Bar */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-center justify-between px-5 py-4">
        <div className="pointer-events-auto">
          <TreeSwitcher
            trees={trees}
            activeTree={activeTree}
            onSelectTree={(id) => {
              setActiveTreeId(id);
              setSelectedPersonId(null);
            }}
            onCreateTree={createTree}
            onCreateSampleLineage={handleCreateSampleLineage}
            onRenameTree={renameTree}
            onDeleteTreeForever={deleteTreeForever}
            buildShareLink={buildShareLink}
          />
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={handleSaveTree}
            className="flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-white shadow-xs hover:opacity-95"
            style={{ background: 'var(--accent)' }}
          >
            {savedBanner ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            <span>
              {syncing
                ? 'Syncing...'
                : savedBanner
                  ? 'Saved'
                  : user
                    ? 'Save Tree'
                    : 'Sign in to Save'}
            </span>
          </button>

          <button
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="cursor-pointer rounded-full border p-2.5 shadow-xs"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
            title="Toggle Light / Dark Mode"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            onClick={handleAuthButtonClick}
            className="flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-xs"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <User className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>{user ? `${user.name} · Sign out` : 'Sign in'}</span>
          </button>
        </div>
      </header>

      {/* Main Canvas */}
      <TreeCanvas
        tree={activeTree}
        selectedPersonId={selectedPersonId}
        onSelectPerson={(id) => setSelectedPersonId(id)}
      />

      {/* Person Inspector Drawer */}
      <InspectorDrawer
        person={selectedPerson}
        people={activeTree?.people || {}}
        unions={activeTree?.unions || {}}
        onClose={() => setSelectedPersonId(null)}
        onSavePerson={upsertPerson}
        onDeletePerson={(personId) => {
          deletePerson(personId);
          setSelectedPersonId(null);
        }}
        onAddRelative={addRelative}
      />

      {/* Post-Save Living Relative Birthday Reminder Popup */}
      {activeBirthdayPrompt && (
        <div
          className="fixed right-5 bottom-20 z-40 w-84 rounded-2xl border p-4 shadow-xl backdrop-blur-md"
          style={{
            background: 'var(--bg-drawer)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="rounded-full p-2"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Bell className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold">Birthday Email Reminder</p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <strong>
                  {activeBirthdayPrompt.firstName} {activeBirthdayPrompt.lastName}
                </strong>{' '}
                is living with a birthday on <strong>{activeBirthdayPrompt.birthDate}</strong>. Send
                you an email notification each year on their birthday?
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => handleBirthdayChoice(true)}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                  style={{ background: 'var(--accent)' }}
                >
                  Enable Email Alert
                </button>
                <button
                  onClick={() => handleBirthdayChoice(false)}
                  className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Not Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Copyright Credit */}
      <footer
        className="pointer-events-none fixed right-4 bottom-3 z-20 text-[11px] tracking-wide opacity-75"
        style={{ color: 'var(--text-secondary)' }}
      >
        © 2026 Made by Aarav Shrivastava
      </footer>

      {/* Single-Window Account Modal */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={setUser} />
    </div>
  );
}