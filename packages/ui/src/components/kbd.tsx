import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/cn';

const kbdVariants = cva(
  'inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-xs font-semibold leading-none tabular-nums select-none shrink-0',
  {
    variants: {
      variant: {
        default: 'border-gray-300 bg-gray-100 text-gray-700 shadow-xs',
        onPrimary:
          'border-white/30 bg-black/20 text-primary-foreground dark:border-black/25 dark:bg-white/25',
        onSolid: 'border-white/35 bg-black/25 text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface KbdProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof kbdVariants> {}

const Kbd = React.forwardRef<HTMLElement, KbdProps>(
  ({ className, variant, ...props }, ref) => (
    <kbd
      ref={ref}
      className={cn(kbdVariants({ variant }), className)}
      {...props}
    />
  ),
);
Kbd.displayName = 'Kbd';

export { Kbd, kbdVariants };
