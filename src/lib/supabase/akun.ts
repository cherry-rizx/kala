import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

// Semua akun Auth (listUsers dibatasi per halaman), 1000 akun per panggilan.
export async function ambilSemuaAkun(admin: SupabaseClient): Promise<{ users: User[]; error: null } | { users: null; error: Error }> {
  const users: User[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return { users: null, error };
    users.push(...data.users);
    if (data.users.length < 1000) return { users, error: null };
  }
}
