import { IconHelp } from '@krazy/ui';

/** The "?" that walks over the screen it sits on. */
export function HelpButton({ onClick, label = 'הסבר על המסך' }: { onClick(): void; label?: string }) {
  return (
    <button className="icon-btn tour-help" onClick={onClick} aria-label={label}>
      <IconHelp />
    </button>
  );
}
