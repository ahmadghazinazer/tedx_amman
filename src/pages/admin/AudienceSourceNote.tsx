import { audienceSourceNote2025 } from '../../content/audienceModel';

export function AudienceSourceNote({ reportPeriod, className }: { reportPeriod: string; className?: string }) {
  return <p className={className}>{audienceSourceNote2025(reportPeriod).map(part =>
    part.bold ? <strong key={part.text}>{part.text}</strong> : part.text)}</p>;
}
