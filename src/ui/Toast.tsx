import { CloseIcon } from './icons';

export type ToastTone = 'info' | 'success' | 'danger';

export interface ToastProps {
  message: string | null;
  tone?: ToastTone;
  onDismiss?: () => void;
}

export function Toast({ message, tone = 'info', onDismiss }: ToastProps) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {message ? (
        <div className={`toast toast--${tone}`} role="status">
          <span className="toast__message">{message}</span>
          {onDismiss ? (
            <button
              type="button"
              className="toast__dismiss"
              onClick={onDismiss}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={14} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
