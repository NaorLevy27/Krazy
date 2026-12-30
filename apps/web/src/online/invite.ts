/** Bringing a friend in with a link: it opens Krazy on the friends screen, ready to add the sender. */
export const inviteLink = (name: string) => `${window.location.origin}${window.location.pathname}#/friends?add=${encodeURIComponent(name)}`;

/** Who sent the link this page was opened with, if it was one. */
export function invitedBy(hash = window.location.hash): string | null {
  const q = hash.indexOf('?');
  if (!hash.startsWith('#/friends') || q < 0) return null;
  const name = new URLSearchParams(hash.slice(q + 1)).get('add')?.trim().slice(0, 20) ?? '';
  return /^[\p{L}\p{N} '"׳״._-]{2,20}$/u.test(name) ? name : null;
}

export const inviteText = (name: string) => `בואו נשחק ב-Krazy! מחכה לך דו־קרב נגד ${name} ⚔️`;
/** Shares the link from the phone's own share sheet, or copies it. Says what happened. */
export async function shareInvite(name: string): Promise<'shared' | 'copied' | 'closed' | 'failed'> {
  const url = inviteLink(name);
  const text = inviteText(name);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Krazy', text, url });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'closed';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
