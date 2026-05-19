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
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-warning-50 text-warning-600">
            <Lock className="h-4 w-4" aria-hidden="true" />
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
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          This is the live Safe AI Cup demo, so creating, editing, and deleting are disabled.
          Everything you can <em>see</em> is real — adapted lessons, AI-generated images,
          narrated audio, engagement events.
        </p>
        <p>Want to run your own copy and try mutations end-to-end? One command:</p>
        <pre className="rounded-md border border-line bg-surface-muted px-3 py-2 font-mono text-xs text-ink-secondary">
          docker compose up -d
        </pre>
      </div>
    </Modal>
  );
}
