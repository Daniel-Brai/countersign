import type { Person } from '../../src/shared/view';

const initials = (name: string): string =>
  name
    .split(' ')
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export const Avatar = ({ person, fallback }: { readonly person: Person | null; readonly fallback: string }) => {
  if (person?.avatarUrl) {
    return <img className="avatar" src={person.avatarUrl} alt="" width={20} height={20} />;
  }

  return <span className="avatar" aria-hidden="true">{initials(person?.name ?? fallback)}</span>;
};
