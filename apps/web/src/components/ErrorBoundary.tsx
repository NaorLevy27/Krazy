import { Component, type ReactNode } from 'react';

interface Props {
  readonly children: ReactNode;
  /** Changing it (another puzzle, another screen) clears the error. */
  readonly resetKey?: string;
  /** What "start over" does here; without it the button reloads the app. */
  readonly onReset?: () => void | Promise<void>;
  readonly resetLabel?: string;
}

/** One broken screen or saved puzzle never leaves the whole app blank. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  private readonly retry = async () => {
    await this.props.onReset?.();
    if (this.props.onReset) this.setState({ failed: false });
    else window.location.reload();
  };

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="load-error" role="alert">
        <p>משהו השתבש במסך הזה. מה שצברת שמור.</p>
        <button className="k-btn k-btn--primary" onClick={() => void this.retry()}>
          {this.props.resetLabel ?? 'לטעון מחדש'}
        </button>
        <a href="#/" onClick={() => this.setState({ failed: false })}>
          לדף הבית
        </a>
      </div>
    );
  }
}
