import { useEffect, useState } from 'react';
import { Bell, Trash2, UserPlus, X } from 'lucide-react';
import type { FamPerson } from '../types/famtree';

interface InspectorDrawerProps {
  person: FamPerson | null;
  onClose: () => void;
  onSavePerson: (updated: FamPerson) => void;
  onDeletePerson: (personId: string) => void;
  onAddRelative: (
    basePersonId: string,
    relation: 'child' | 'partner' | 'parent',
    firstName: string,
    lastName: string
  ) => void;
}

export function InspectorDrawer({
  person,
  onClose,
  onSavePerson,
  onDeletePerson,
  onAddRelative,
}: InspectorDrawerProps) {
  const [draft, setDraft] = useState<FamPerson | null>(person);
  const [relType, setRelType] = useState<'child' | 'partner' | 'parent'>('child');
  const [relFirst, setRelFirst] = useState('');
  const [relLast, setRelLast] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(person);
    setConfirmDelete(false);
  }, [person]);

  if (!draft) return null;

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    onSavePerson(draft);
  }

  function handleAddRel(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !relFirst.trim()) return;
    onAddRelative(draft.id, relType, relFirst.trim(), relLast.trim() || draft.lastName);
    setRelFirst('');
    setRelLast('');
  }

  return (
    <aside
      className="fixed top-20 right-4 bottom-20 z-30 flex w-88 flex-col overflow-y-auto rounded-2xl border p-5 shadow-xl backdrop-blur-md"
      style={{
        background: 'var(--bg-drawer)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-center justify-between pb-3">
        <span
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-secondary)' }}
        >
          Person Details
        </span>
        <button onClick={onClose} className="cursor-pointer rounded-full p-1 hover:opacity-75">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={handleUpdate}
        className="space-y-3 border-b pb-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              First name
            </label>
            <input
              value={draft.firstName}
              onChange={(e) => setDraft({ ...draft, firstName: e.target.value })}
              className="w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-sm outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
              Last name
            </label>
            <input
              value={draft.lastName}
              onChange={(e) => setDraft({ ...draft, lastName: e.target.value })}
              className="w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-sm outline-none"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={draft.isLiving}
            onChange={(e) => setDraft({ ...draft, isLiving: e.target.checked })}
          />
          <span>Living relative</span>
        </label>

        <div>
          <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
            Birthday
          </label>
          <input
            type="date"
            value={draft.birthDate || ''}
            onChange={(e) =>
              setDraft({ ...draft, birthDate: e.target.value, promptedBirthdayFor: undefined })
            }
            className="w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-sm outline-none"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </div>

        {draft.isLiving && draft.birthDate && (
          <label
            className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span className="flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>Birthday email alert</span>
            </span>
            <input
              type="checkbox"
              checked={draft.notifyBirthday}
              onChange={(e) => setDraft({ ...draft, notifyBirthday: e.target.checked })}
            />
          </label>
        )}

        <div>
          <label className="mb-1 block text-xs" style={{ color: 'var(--text-secondary)' }}>
            Notes / Bio
          </label>
          <textarea
            rows={2}
            value={draft.bio || ''}
            onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
            className="w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-xs outline-none"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </div>

        <button
          type="submit"
          className="w-full cursor-pointer rounded-lg py-2 text-xs font-medium text-white"
          style={{ background: 'var(--accent)' }}
        >
          Apply Changes
        </button>
      </form>

      <form
        onSubmit={handleAddRel}
        className="mt-4 space-y-2.5 border-b pb-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <p className="flex items-center gap-1.5 text-xs font-semibold">
          <UserPlus className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <span>Add Relative</span>
        </p>
        <select
          value={relType}
          onChange={(e) => setRelType(e.target.value as 'child' | 'partner' | 'parent')}
          className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <option value="child">Child</option>
          <option value="partner">Partner / Spouse</option>
          <option value="parent">Parent</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input
            placeholder="First name"
            value={relFirst}
            onChange={(e) => setRelFirst(e.target.value)}
            className="rounded-lg border bg-transparent px-2.5 py-1.5 text-xs outline-none"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <input
            placeholder="Last name"
            value={relLast}
            onChange={(e) => setRelLast(e.target.value)}
            className="rounded-lg border bg-transparent px-2.5 py-1.5 text-xs outline-none"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </div>
        <button
          type="submit"
          className="w-full cursor-pointer rounded-lg border py-1.5 text-xs font-medium hover:opacity-85"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          Add to Tree
        </button>
      </form>

      {/* Delete Person Section */}
      <div className="mt-4">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium hover:opacity-85"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger, #b84a39)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove {draft.firstName} from Tree</span>
          </button>
        ) : (
          <div className="space-y-2 rounded-xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Remove <strong>{draft.firstName} {draft.lastName}</strong> from this tree?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 cursor-pointer rounded-lg border py-1.5 text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePerson(draft.id);
                  setConfirmDelete(false);
                }}
                className="flex-1 cursor-pointer rounded-lg py-1.5 text-xs font-medium text-white"
                style={{ background: 'var(--danger, #b84a39)' }}
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}