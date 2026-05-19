import { LucideIcon } from 'lucide-react';

type Size = 'xs' | 'sm' | 'md' | 'lg';

const sizePx: Record<Size, number> = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 28,
};

interface IconProps {
  icon: LucideIcon;
  size?: Size;
  className?: string;
  label?: string;
}

export function Icon({ icon: I, size = 'sm', className = '', label }: IconProps) {
  return (
    <I
      size={sizePx[size]}
      strokeWidth={1.75}
      className={className}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
