export function FormPrivacyLink({ label = 'Privacy information' }: { label?: string }) {
  return (
    <a href="/legal#privacy" target="_blank" rel="noopener noreferrer">
      {label} <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
