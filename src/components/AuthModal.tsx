import { useState } from 'react';
import { supabase } from '../services/supabaseClient';
import type { FamUser } from '../types/famtree';

type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: FamUser) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }
    if (mode === 'signup' && !email.trim()) {
      setError('Please enter your email for birthday reminders and recovery.');
      return;
    }

    // Fallback to local session if Supabase keys are missing
    if (!supabase) {
      onSuccess({
        username: cleanUsername,
        name: mode === 'signup' && fullName.trim() ? fullName.trim() : cleanUsername,
        email: mode === 'signup' ? email.trim() : `${cleanUsername}@famtree.local`,
      });
      onClose();
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const cleanEmail = email.trim().toLowerCase();
        const displayName = fullName.trim() || cleanUsername;

        // Check if username is already taken
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('username')
          .eq('username', cleanUsername)
          .maybeSingle();

        if (existingUser) {
          setError('That username is already taken. Please choose another.');
          setLoading(false);
          return;
        }

        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { username: cleanUsername, full_name: displayName },
          },
        });

        if (signUpErr) throw signUpErr;

        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            username: cleanUsername,
            full_name: displayName,
            email: cleanEmail,
          });

          onSuccess({
            id: data.user.id,
            username: cleanUsername,
            name: displayName,
            email: cleanEmail,
          });
          onClose();
        }
      } else {
        // Resolve username -> email via public.profiles (or allow typing email directly)
        let loginEmail = cleanUsername;
        let profileName = cleanUsername;
        let resolvedUsername = cleanUsername;

        if (!cleanUsername.includes('@')) {
          const { data: profile, error: lookupErr } = await supabase
            .from('profiles')
            .select('username, full_name, email')
            .eq('username', cleanUsername)
            .maybeSingle();

          if (lookupErr) throw lookupErr;
          if (!profile?.email) {
            setError('No FamTree account found with that username.');
            setLoading(false);
            return;
          }
          loginEmail = profile.email;
          profileName = profile.full_name || profile.username;
          resolvedUsername = profile.username;
        }

        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });

        if (signInErr) throw signInErr;

        if (data.user) {
          onSuccess({
            id: data.user.id,
            username: resolvedUsername,
            name: profileName,
            email: data.user.email || loginEmail,
          });
          onClose();
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError('');
    setInfoMessage('');
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanUsername) {
      setInfoMessage('Enter your username above first, then click recovery again.');
      return;
    }

    if (!supabase) {
      setInfoMessage(`Recovery link requested for "${cleanUsername}".`);
      return;
    }

    setLoading(true);
    try {
      let targetEmail = cleanUsername;
      if (!cleanUsername.includes('@')) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('email')
          .eq('username', cleanUsername)
          .maybeSingle();

        if (!profile?.email) {
          setError('No account found with that username.');
          setLoading(false);
          return;
        }
        targetEmail = profile.email;
      }

      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: window.location.origin,
      });
      if (resetErr) throw resetErr;

      setInfoMessage('Password recovery email sent! Check your inbox.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send recovery email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-xl"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
              <input
                type="radio"
                name="famtreeAuthMode"
                checked={mode === 'signup'}
                onChange={() => {
                  setMode('signup');
                  setError('');
                  setInfoMessage('');
                }}
              />
              <span>Create new FamTree account</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
              <input
                type="radio"
                name="famtreeAuthMode"
                checked={mode === 'login'}
                onChange={() => {
                  setMode('login');
                  setError('');
                  setInfoMessage('');
                }}
              />
              <span>Log in to my FamTree account</span>
            </label>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Username
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-subtle)' }}
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="mt-1.5 cursor-pointer text-xs underline"
                  style={{ color: 'var(--accent)' }}
                >
                  I forgot my username or password
                </button>
              )}
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Your name
                  </label>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav"
                    className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Your email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Email needed for birthday reminders &amp; password recovery. Never spammed or sold.
                </p>
              </>
            )}
          </div>

          {error && (
            <p className="text-xs" style={{ color: 'var(--danger)' }}>
              {error}
            </p>
          )}
          {infoMessage && (
            <p className="text-xs" style={{ color: 'var(--accent)' }}>
              {infoMessage}
            </p>
          )}

          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            By signing in you agree to the Terms of Use and Privacy Policy.
          </p>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {loading
                ? 'Please wait...'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Log in'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border px-4 py-2 text-sm"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Cancel sign in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}