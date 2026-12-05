import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  FolderPlus,
  History,
  Pencil,
  Share2,
  Trash2,
  Trees,
} from 'lucide-react';
import type { FamTreeDoc } from '../types/famtree';

interface TreeSwitcherProps {
  trees: FamTreeDoc[];
  activeTree: FamTreeDoc;
  onSelectTree: (id: string) => void;
  onCreateTree: (title?: string) => void;
  onCreateSampleLineage: () => void;
  onRenameTree: (id: string, newTitle: string) => void;
  onDeleteTreeForever: (id: string) => void;
  buildShareLink: (id: string, permission: 'view' | 'edit') => string;
}

export function TreeSwitcher({
  trees,
  activeTree,
  onSelectTree,
  onCreateTree,
  onCreateSampleLineage,
  onRenameTree,
  onDeleteTreeForever,
  buildShareLink,
}: TreeSwitcherProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePermission, setSharePermission] = useState<'view' | 'edit'>('view');
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FamTreeDoc | null>(null);

  function startRename(tree: FamTreeDoc) {
    setRenamingId(tree.id);
    setRenameValue(tree.title);
  }

  function commitRename(id: string) {
    if (renameValue.trim()) {
      onRenameTree(id, renameValue.trim());
    }
    setRenamingId(null);
  }

  const shareUrl = buildShareLink(activeTree.id, sharePermission);

  async function copyShareUrl() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <div className="relative flex items-center gap-2">
        <div
          className="flex items-center gap-2 rounded-full border px-3.5 py-2 shadow-xs"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <Trees className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="text-sm font-semibold tracking-tight">FamTree</span>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>

          {renamingId === activeTree.id ? (
            <input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={() => commitRename(activeTree.id)}
              onKeyDown={(e) => e.key === 'Enter' && commitRename(activeTree.id)}
              className="w-36 rounded border bg-transparent px-1.5 py-0.5 text-sm outline-none"
              style={{ borderColor: 'var(--accent)' }}
              autoFocus
            />
          ) : (
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"
            >
              <span className="max-w-40 truncate">{activeTree.title}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>
          )}

          <button
            onClick={() => startRename(activeTree)}
            className="cursor-pointer rounded-full p-1 opacity-70 hover:opacity-100"
            title="Rename current tree"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          onClick={() => setShareOpen(true)}
          className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium shadow-xs hover:opacity-90"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <Share2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <span>Share</span>
        </button>

        {menuOpen && (
          <div
            className="absolute top-12 left-0 z-40 w-80 rounded-2xl border p-2 shadow-xl"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-1.5 flex items-center justify-between gap-1.5 px-2 py-1">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Your Trees ({trees.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    onCreateSampleLineage();
                    setMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium hover:opacity-85"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  title="Create a 120-generation sample lineage tree"
                >
                  <History className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                  <span>Sample Lineage</span>
                </button>
                <button
                  onClick={() => {
                    onCreateTree();
                    setMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-white"
                  style={{ background: 'var(--accent)' }}
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>New Tree</span>
                </button>
              </div>
            </div>

            <div className="max-h-64 space-y-1 overflow-y-auto">
              {trees.map((t) => {
                const isActive = t.id === activeTree.id;
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl px-2.5 py-2 text-sm"
                    style={{
                      background: isActive ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    {renamingId === t.id ? (
                      <input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => commitRename(t.id)}
                        onKeyDown={(e) => e.key === 'Enter' && commitRename(t.id)}
                        className="flex-1 rounded border bg-transparent px-1.5 py-0.5 text-sm outline-none"
                        style={{ borderColor: 'var(--accent)' }}
                        autoFocus
                      />
                    ) : (
                      <button
                        onClick={() => {
                          onSelectTree(t.id);
                          setMenuOpen(false);
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {Object.keys(t.people).length} members
                        </p>
                      </button>
                    )}

                    <div className="ml-2 flex items-center gap-1">
                      <button
                        onClick={() => startRename(t)}
                        className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
                        title="Rename tree"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setDeleteTarget(t);
                        }}
                        className="cursor-pointer rounded p-1 opacity-75 hover:opacity-100"
                        style={{ color: 'var(--danger)' }}
                        title="Delete tree permanently"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {shareOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="text-base font-semibold">Share “{activeTree.title}”</h3>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Anyone with this link can open a snapshot of your family tree.
            </p>

            <div className="mt-4 flex gap-2">
              {(['view', 'edit'] as const).map((perm) => (
                <button
                  key={perm}
                  onClick={() => setSharePermission(perm)}
                  className="flex-1 cursor-pointer rounded-lg border py-2 text-xs font-medium"
                  style={{
                    borderColor:
                      sharePermission === perm ? 'var(--accent)' : 'var(--border-subtle)',
                    background: sharePermission === perm ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  {perm === 'view' ? 'Read-only View' : 'Collaborative Edit'}
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 rounded-lg border bg-transparent px-3 py-2 text-xs outline-none"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <button
                onClick={copyShareUrl}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-white"
                style={{ background: 'var(--accent)' }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShareOpen(false)}
                className="cursor-pointer rounded-lg border px-4 py-1.5 text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-xl"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-3">
              <div
                className="rounded-full p-2"
                style={{ background: 'rgba(184, 74, 57, 0.14)', color: 'var(--danger)' }}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold">
                  Delete “{deleteTarget.title}” forever?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Warning: Once you click <strong>OK</strong>, this family tree, all its members,
                  and its birthday reminders will be permanently deleted forever and cannot be
                  recovered.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-lg border px-4 py-2 text-xs font-medium"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onDeleteTreeForever(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="cursor-pointer rounded-lg px-4 py-2 text-xs font-medium text-white"
                style={{ background: 'var(--danger)' }}
              >
                OK, Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}