import type { ProgrammeSession } from '../lib/programme';

export default function ProgrammeListing({ sessions }: { sessions: ProgrammeSession[] }) {
  return (
    <ol className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white px-5 text-zinc-900 sm:px-8">
      {sessions.map((item) => (
        <li key={item.id} className="grid gap-2 py-6 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <div>
            <p className="font-semibold text-red-800">{item.time_range}</p>
            {item.duration && <p className="text-sm text-zinc-600">{item.duration}</p>}
          </div>
          <div className="min-w-0">
            <h3 className="break-words text-lg font-bold">{item.title}</h3>
            {item.description && (
              <p className="mt-1 whitespace-pre-wrap break-words text-zinc-700">{item.description}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
