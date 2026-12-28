import { Button, IconButton } from '../ui/Button';
import { AlertTriangleIcon, CloseIcon } from '../ui/icons';

export interface StorageBannerProps {
  error: string | null;
  onDismiss: () => void;
}

export function StorageBanner({ error, onDismiss }: StorageBannerProps) {
  if (!error) return null;

  return (
    <div className="storage-banner" role="alert">
      <div className="container storage-banner__inner">
        <span className="storage-banner__icon" aria-hidden="true">
          <AlertTriangleIcon size={18} />
        </span>
        <p className="storage-banner__message">{error}</p>
        <div className="storage-banner__actions">
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            Reload
          </Button>
          <IconButton
            label="Dismiss storage warning"
            icon={<CloseIcon size={16} />}
            onClick={onDismiss}
          />
        </div>
      </div>
    </div>
  );
}
