/** Who may use the dashboard: the owner, plus any signed-in user whose confirmed email is on the allow-list. Everyone acts on the owner's data. */
export type AuthUser = { id: string; email?: string | null; email_confirmed_at?: string | null };

export function parseAllowed(list: string | undefined): Set<string> {
  return new Set((list ?? "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean));
}
export function isAllowedUser(user: AuthUser | null | undefined, ownerId: string | undefined, allowed: Set<string>): boolean {
  if (!user || !ownerId) return false;
  if (user.id === ownerId) return true;
  return !!user.email && !!user.email_confirmed_at && allowed.has(user.email.trim().toLowerCase());
}
