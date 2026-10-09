import { Navigate, useLocation } from 'react-router-dom';

// Keep previously shared links working after consolidating the 2025 archive.
export default function PastTalks() {
  const { hash } = useLocation();
  return <Navigate to={`/legacy${hash || '#talks'}`} replace />;
}
