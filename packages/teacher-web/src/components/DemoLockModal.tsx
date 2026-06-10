import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

export function DemoLockModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onBlocked = () => setOpen(true);
    window.addEventListener('lumi:demo-blocked', onBlocked as EventListener);
    return () => window.removeEventListener('lumi:demo-blocked', onBlocked as EventListener);
  }, []);

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={
        <span className="inline-flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-warning-100 to-warning-50 text-warning-700 ring-1 ring-warning-500/30">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-base font-bold">Read-only demo</span>
        </span>
      }
      footer={<Button onClick={() => setOpen(false)}>Got it</Button>}
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        This is the live <span className="font-semibold text-ink-primary">Safe AI Cup</span>{' '}
        demo, so creating, editing, and deleting are turned off. Everything you can browse -
        lessons, students, AI-generated images, narrated audio - is real.
      </p>
    </Modal>
  );
}
