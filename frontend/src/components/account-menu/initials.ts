// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/account-menu/
/** The up to two initials of a name (or of the email when the name is empty), upper case; "?" when there is nothing. */
function initialsOf(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0]?.trim() || '';
  const words = source.split(/[\s._-]+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  const text = letters.map((word) => Array.from(word ?? '')[0] ?? '').join('');
  return text ? text.toLocaleUpperCase() : '?';
}

export { initialsOf };
