import { useEffect, useState } from 'react';
import {
  deleteTreeFromCloud,
  supabase,
  syncTreeToCloud,
} from '../services/supabaseClient';
import type { FamPerson, FamTreeDoc, FamUser } from '../types/famtree';

function getStorageKey(userId?: string) {
  return userId ? `famtree_trees_v1_${userId}` : 'famtree_trees_v1_guest';
}

function getActiveKey(userId?: string) {
  return userId ? `famtree_active_id_v1_${userId}` : 'famtree_active_id_v1_guest';
}

function createStarterTree(ownerUsername = 'guest', title = 'My FamTree'): FamTreeDoc {
  const treeId = `tree_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const rootId = 'p_root_1';
  const partnerId = 'p_root_2';
  const childId = 'p_child_1';
  const unionId = 'u_1';

  return {
    id: treeId,
    ownerUsername,
    title,
    updatedAt: new Date().toISOString(),
    people: {
      [rootId]: {
        id: rootId,
        firstName: 'Parent',
        lastName: 'One',
        generation: 0,
        x: -170,
        y: -90,
        isLiving: true,
        birthDate: '1980-01-01',
        notifyBirthday: false,
      },
      [partnerId]: {
        id: partnerId,
        firstName: 'Parent',
        lastName: 'Two',
        generation: 0,
        x: 170,
        y: -90,
        isLiving: true,
        birthDate: '1982-01-01',
        notifyBirthday: false,
      },
      [childId]: {
        id: childId,
        firstName: 'Child',
        lastName: 'One',
        generation: 1,
        x: 0,
        y: 110,
        isLiving: true,
        birthDate: '2010-01-01',
        notifyBirthday: false,
        parentUnionId: unionId,
      },
    },
    unions: {
      [unionId]: {
        id: unionId,
        partner1Id: rootId,
        partner2Id: partnerId,
        type: 'married',
      },
    },
  };
}

function loadCachedTrees(userId: string | undefined, ownerUsername: string): Record<string, FamTreeDoc> {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Object.keys(parsed).length > 0) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  const starter = createStarterTree(ownerUsername);
  return { [starter.id]: starter };
}

export function useFamTreeStore(user: FamUser | null) {
  const ownerUsername = user?.username || 'guest';
  const userId = user?.id;

  const [trees, setTrees] = useState<Record<string, FamTreeDoc>>(() =>
    loadCachedTrees(userId, ownerUsername)
  );

  const [activeTreeId, setActiveTreeId] = useState<string>(() => {
    const saved = localStorage.getItem(getActiveKey(userId));
    const initial = loadCachedTrees(userId, ownerUsername);
    return saved && initial[saved] ? saved : Object.keys(initial)[0];
  });

  const [syncing, setSyncing] = useState(false);

  // Switch between guest cache and authenticated user's Supabase account
  useEffect(() => {
    // Reset local state to the scoped cache for this userId (or clean guest tree on logout)
    const scoped = loadCachedTrees(userId, ownerUsername);
    setTrees(scoped);
    const savedActive = localStorage.getItem(getActiveKey(userId));
    setActiveTreeId(savedActive && scoped[savedActive] ? savedActive : Object.keys(scoped)[0]);

    if (!supabase || !userId) return;

    let cancelled = false;
    (async () => {
      setSyncing(true);
      const { data, error } = await supabase
        .from('fam_trees')
        .select('*')
        .eq('owner_id', userId)
        .order('updated_at', { ascending: false });

      if (cancelled) return;
      setSyncing(false);

      if (!error && data) {
        if (data.length > 0) {
          const mapped: Record<string, FamTreeDoc> = {};
          for (const row of data) {
            mapped[row.id] = {
              id: row.id,
              ownerUsername: user.username,
              title: row.title,
              updatedAt: row.updated_at,
              people: row.people || {},
              unions: row.unions || {},
            };
          }
          setTrees(mapped);
          setActiveTreeId((prev) => (prev && mapped[prev] ? prev : data[0].id));
        } else {
          // Brand new account with no cloud trees yet: start fresh and save starter tree to their account
          const freshStarter = createStarterTree(user.username, 'My FamTree');
          setTrees({ [freshStarter.id]: freshStarter });
          setActiveTreeId(freshStarter.id);
          await syncTreeToCloud(freshStarter, userId, user.email);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Persist locally scoped strictly to the current account (or guest)
  useEffect(() => {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(trees));
  }, [trees, userId]);

  useEffect(() => {
    if (activeTreeId) {
      localStorage.setItem(getActiveKey(userId), activeTreeId);
    }
  }, [activeTreeId, userId]);

  const activeTree = trees[activeTreeId] || Object.values(trees)[0];

  async function saveActiveTreeToCloud(treeToSave?: FamTreeDoc): Promise<boolean> {
    const target = treeToSave || activeTree;
    if (!target || !user?.id) return false;
    setSyncing(true);
    try {
      await syncTreeToCloud(target, user.id, user.email);
      return true;
    } finally {
      setSyncing(false);
    }
  }

  function createTree(title?: string) {
    const count = Object.keys(trees).length + 1;
    const newTree = createStarterTree(ownerUsername, title?.trim() || `FamTree #${count}`);
    setTrees((prev) => ({ ...prev, [newTree.id]: newTree }));
    setActiveTreeId(newTree.id);
    if (user?.id) {
      void syncTreeToCloud(newTree, user.id, user.email);
    }
    return newTree;
  }

  function renameTree(treeId: string, newTitle: string) {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setTrees((prev) => {
      const target = prev[treeId];
      if (!target) return prev;
      const updated = { ...target, title: trimmed, updatedAt: new Date().toISOString() };
      if (user?.id) {
        void syncTreeToCloud(updated, user.id, user.email);
      }
      return { ...prev, [treeId]: updated };
    });
  }

  function deleteTreeForever(treeId: string) {
    if (user?.id) {
      void deleteTreeFromCloud(treeId);
    }
    setTrees((prev) => {
      const next = { ...prev };
      delete next[treeId];
      const remainingIds = Object.keys(next);
      if (remainingIds.length === 0) {
        const fallback = createStarterTree(ownerUsername, 'My FamTree');
        setActiveTreeId(fallback.id);
        if (user?.id) {
          void syncTreeToCloud(fallback, user.id, user.email);
        }
        return { [fallback.id]: fallback };
      }
      if (activeTreeId === treeId) {
        setActiveTreeId(remainingIds[0]);
      }
      return next;
    });
  }

  function upsertPerson(person: FamPerson) {
    if (!activeTree) return;
    const updatedTree: FamTreeDoc = {
      ...activeTree,
      updatedAt: new Date().toISOString(),
      people: { ...activeTree.people, [person.id]: person },
    };
    setTrees((prev) => ({ ...prev, [activeTree.id]: updatedTree }));
    if (user?.id) {
      void syncTreeToCloud(updatedTree, user.id, user.email);
    }
  }

  function deletePerson(personId: string) {
    if (!activeTree || !activeTree.people[personId]) return;

    const nextPeople = { ...activeTree.people };
    delete nextPeople[personId];

    const nextUnions = { ...activeTree.unions };
    for (const [unionId, union] of Object.entries(nextUnions)) {
      if (union.partner1Id === personId && union.partner2Id) {
        nextUnions[unionId] = {
          ...union,
          partner1Id: union.partner2Id,
          partner2Id: undefined,
        };
      } else if (union.partner2Id === personId) {
        nextUnions[unionId] = {
          ...union,
          partner2Id: undefined,
        };
      } else if (union.partner1Id === personId && !union.partner2Id) {
        delete nextUnions[unionId];
        for (const [personKey, person] of Object.entries(nextPeople)) {
          if (person.parentUnionId === unionId) {
            nextPeople[personKey] = {
              ...person,
              parentUnionId: undefined,
            };
          }
        }
      }
    }

    const updatedTree: FamTreeDoc = {
      ...activeTree,
      updatedAt: new Date().toISOString(),
      people: nextPeople,
      unions: nextUnions,
    };

    setTrees((prev) => ({ ...prev, [activeTree.id]: updatedTree }));
    if (user?.id) {
      void syncTreeToCloud(updatedTree, user.id, user.email);
    }
  }

  function addRelative(
    basePersonId: string,
    relation: 'child' | 'partner' | 'parent',
    firstName: string,
    lastName: string,
    unionId?: string
  ) {
    if (!activeTree) return;
    const base = activeTree.people[basePersonId];
    if (!base) return;

    const newId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const nextPeople = { ...activeTree.people };
    const nextUnions = { ...activeTree.unions };

    if (relation === 'partner') {
      const uId = `u_${Date.now()}`;
      const partnerX = base.x + 280;
      const shiftAmount = 280;
      const collisionThreshold = partnerX - 110;

      for (const [personKey, p] of Object.entries(nextPeople)) {
        if (personKey !== base.id && p.generation === base.generation && p.x >= collisionThreshold) {
          nextPeople[personKey] = {
            ...p,
            x: p.x + shiftAmount,
          };
        }
      }

      nextPeople[newId] = {
        id: newId,
        firstName,
        lastName: lastName || base.lastName,
        generation: base.generation,
        x: partnerX,
        y: base.y,
        isLiving: true,
        notifyBirthday: false,
      };
      nextUnions[uId] = { id: uId, partner1Id: base.id, partner2Id: newId, type: 'married' };
    } else if (relation === 'child') {
      let union = unionId
        ? nextUnions[unionId]
        : Object.values(nextUnions).find(
            (u) => u.partner1Id === base.id || u.partner2Id === base.id
          );

      if (!union) {
        const uId = `u_${Date.now()}`;
        union = { id: uId, partner1Id: base.id, type: 'married' };
        nextUnions[uId] = union;
      }

      const p1 = nextPeople[union.partner1Id];
      const p2 = union.partner2Id ? nextPeople[union.partner2Id] : undefined;
      const centerX = p1 && p2 ? (p1.x + p2.x) / 2 : base.x;
      const targetGen = base.generation + 1;

      const existingChildren = Object.values(nextPeople).filter(
        (p) => p.parentUnionId === union!.id
      );
      const genOccupants = Object.values(nextPeople).filter(
        (p) => p.generation === targetGen
      );

      const spacing = 280;
      const childX =
        existingChildren.length === 0 && genOccupants.length === 0
          ? Math.round(centerX)
          : Math.max(...genOccupants.map((p) => p.x)) + spacing;

      nextPeople[newId] = {
        id: newId,
        firstName,
        lastName: lastName || base.lastName,
        generation: targetGen,
        x: childX,
        y: base.y + 200,
        isLiving: true,
        notifyBirthday: false,
        parentUnionId: union.id,
      };
    } else if (relation === 'parent') {
      const uId = base.parentUnionId || `u_${Date.now()}`;
      const existingUnion = nextUnions[uId];
      if (!existingUnion) {
        nextUnions[uId] = { id: uId, partner1Id: newId, type: 'married' };
        nextPeople[base.id] = { ...base, parentUnionId: uId };
      } else if (!existingUnion.partner2Id) {
        nextUnions[uId] = { ...existingUnion, partner2Id: newId };
      }
      nextPeople[newId] = {
        id: newId,
        firstName,
        lastName: lastName || base.lastName,
        generation: base.generation - 1,
        x: existingUnion ? base.x + 170 : base.x - 170,
        y: base.y - 200,
        isLiving: true,
        notifyBirthday: false,
      };
    }

    const updatedTree: FamTreeDoc = {
      ...activeTree,
      updatedAt: new Date().toISOString(),
      people: nextPeople,
      unions: nextUnions,
    };

    setTrees((prev) => ({ ...prev, [activeTree.id]: updatedTree }));
    if (user?.id) {
      void syncTreeToCloud(updatedTree, user.id, user.email);
    }
  }

  function buildShareLink(treeId: string, permission: 'view' | 'edit'): string {
    const target = trees[treeId];
    if (!target) return window.location.href;
    const payload = btoa(encodeURIComponent(JSON.stringify({ permission, tree: target })));
    const url = new URL(window.location.href);
    url.searchParams.set('share', payload);
    return url.toString();
  }

  function getBirthdayReminderCandidates(): FamPerson[] {
    if (!activeTree) return [];
    return Object.values(activeTree.people).filter(
      (p) =>
        p.isLiving &&
        Boolean(p.birthDate) &&
        !p.notifyBirthday &&
        p.promptedBirthdayFor !== p.birthDate
    );
  }

  function respondToBirthdayPrompt(personId: string, enable: boolean) {
    if (!activeTree) return;
    const person = activeTree.people[personId];
    if (!person) return;
    upsertPerson({
      ...person,
      notifyBirthday: enable,
      promptedBirthdayFor: person.birthDate,
    });
  }

  return {
    trees: Object.values(trees),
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
  };
}