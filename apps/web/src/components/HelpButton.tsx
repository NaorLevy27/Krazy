import { IconHelp } from '@krazy/ui';

/** The "?" that walks over the screen it sits on. */
export function HelpButton({ onClick }: { onClick(): void }) {
  return (
    <button className="icon-btn tour-help" onClick={onClick} aria-label="הסבר על המסך">
      <IconHelp />
    </button>
  );
}
