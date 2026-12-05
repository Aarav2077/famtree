import { createClient } from '@supabase/supabase-js';
import type { FamTreeDoc } from '../types/famtree';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export async function syncTreeToCloud(tree: FamTreeDoc, ownerId: string, ownerEmail: string) {
  if (!supabase) return;

  await supabase.from('fam_trees').upsert({
    id: tree.id,
    owner_id: ownerId,
    title: tree.title,
    people: tree.people,
    unions: tree.unions,
    updated_at: new Date().toISOString(),
  });

  const activeAlerts = Object.values(tree.people)
    .filter((p) => p.isLiving && p.notifyBirthday && p.birthDate)
    .map((p) => {
      const [, month, day] = p.birthDate!.split('-').map(Number);
      return {
        owner_id: ownerId,
        tree_id: tree.id,
        person_id: p.id,
        person_name: `${p.firstName} ${p.lastName}`.trim(),
        birth_month: month,
        birth_day: day,
        recipient_email: ownerEmail,
      };
    });

  await supabase.from('birthday_alerts').delete().eq('tree_id', tree.id);
  if (activeAlerts.length > 0) {
    await supabase.from('birthday_alerts').insert(activeAlerts);
  }
}

export async function deleteTreeFromCloud(treeId: string) {
  if (!supabase) return;
  await supabase.from('fam_trees').delete().eq('id', treeId);
}