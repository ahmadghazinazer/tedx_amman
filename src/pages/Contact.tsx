import { Navigate, useLocation } from 'react-router-dom';
export default function Contact() {
  const { hash } = useLocation();
  const section = hash === '#waitlist' ? 'waitlist' : hash === '#ai-section' ? 'ai-section' : 'contact';
  return <Navigate to={`/about#${section}`} replace />;
}
