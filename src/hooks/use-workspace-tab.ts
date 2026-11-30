import { useLocation, useNavigate } from 'react-router-dom';

const hashFor = (name: string) => name.toLowerCase().replace(/\s*&\s*/g, '-').replace(/\s+/g, '-');

export function useWorkspaceTab<T extends string>(tabs: readonly T[], fallback: T): [T, (tab: T) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const active = tabs.find(tab => hashFor(tab) === location.hash.slice(1)) ?? fallback;
  return [active, tab => {
    if (tab === active || !tabs.includes(tab)) return;
    navigate({pathname:location.pathname, search:location.search, hash:tab === fallback ? '' : hashFor(tab)});
  }];
}
