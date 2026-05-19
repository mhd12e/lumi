interface SpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const sizeClass = {
  xs: 'h-4 w-4 border',
  sm: 'h-5 w-5 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-2',
};

export function Spinner({ size = 'md', label, className = '' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label || 'Loading'}
      className={[
        'inline-block rounded-full border-current border-t-transparent animate-spin text-lumi-500',
        sizeClass[size],
        className,
      ].join(' ')}
    />
  );
}

export function CenteredSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-12">
      <Spinner size="lg" label={label} />
    </div>
  );
}
