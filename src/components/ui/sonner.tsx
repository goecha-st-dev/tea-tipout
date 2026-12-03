import { useSyncExternalStore } from 'react';
import { Toaster } from 'sonner';
import { CheckCircle2, Info, AlertTriangle, CircleX, Loader2 } from 'lucide-react';
import { ConfirmationToast } from './confirmation-toast';
import { getConfirmation, subscribeConfirmation, settleConfirmation } from '@/lib/confirmation';
import './sonner.css';

/** Single application-wide notification and confirmation host. */
export function NotificationHost() {
  const pending = useSyncExternalStore(subscribeConfirmation, getConfirmation, getConfirmation);
  return <>
    <Toaster position="bottom-center" closeButton duration={4200} visibleToasts={3}
      mobileOffset={{ bottom: 'calc(env(safe-area-inset-bottom) + 5.6rem)', left: 12, right: 12 }}
      offset={{ bottom: 28 }}
      icons={{ success: <CheckCircle2 size={19} />, info: <Info size={19} />,
        warning: <AlertTriangle size={19} />, error: <CircleX size={19} />,
        loading: <Loader2 size={19} className="notification-spinner" /> }} />
    {pending && <ConfirmationToast
      title={pending.title ?? 'Confirm change'}
      message={pending.message}
      confirmLabel={pending.confirmLabel ?? 'Continue'}
      intent={pending.intent}
      onConfirm={() => settleConfirmation(true)}
      onCancel={() => settleConfirmation(false)}
    />}
  </>;
}
