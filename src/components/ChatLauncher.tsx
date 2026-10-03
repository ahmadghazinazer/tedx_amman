import { lazy, Suspense, useState } from 'react';

const Chatbot = lazy(() => import('./Chatbot'));

export default function ChatLauncher() {
  const [activated, setActivated] = useState(false);
  const launcher = (
    <button
      type="button"
      onClick={() => setActivated(true)}
      aria-label={activated ? 'Loading TEDxAmman AI chat' : 'Open TEDxAmman AI chat'}
      aria-busy={activated}
      className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-4 sm:right-6 bg-ted-red text-white p-4 rounded-full shadow-xl z-50 border-2 border-white/20 hover:bg-red-700 focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-ted-red"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-1 1v-9.5a9 9 0 0 1 18 0Z"/><path d="M7 10h10M7 14h6"/></svg>
    </button>
  );
  return activated ? <Suspense fallback={launcher}><Chatbot initiallyOpen /></Suspense> : launcher;
}
