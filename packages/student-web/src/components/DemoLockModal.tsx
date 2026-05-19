import { useEffect, useState } from 'react';
import { Github, Lock } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

const REPO_URL = 'https://github.com/mhd12e/lumi';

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
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-warning-50 text-warning-600">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          Read-only demo
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => setOpen(false)}>Got it</Button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-md btn-primary"
          >
            <Github className="h-4 w-4" aria-hidden="true" />
            Open on GitHub
          </a>
        </>
      }
    >
      <div className="space-y-3 leading-relaxed">
        <p>
          This action is disabled on the live demo. Everything you can <em>see</em> is real — your
          lesson, the AI-generated images, the narrated audio.
        </p>
        <p>Want to try the full thing?</p>
        <pre className="rounded-md border border-line bg-surface-muted px-3 py-2 font-mono text-sm text-ink-secondary">
          docker compose up -d
        </pre>
      </div>
    </Modal>
  );
}
