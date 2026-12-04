import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Shadcn Base UI button with the existing tea theme and compatible variants. */
export const buttonVariants = cva('ui-button', {
  variants: {
    variant: {
      default: 'ui-button-default',
      outline: 'ui-button-outline',
      ghost: 'ui-button-ghost',
      danger: 'ui-button-danger',
    },
    size: { default: 'ui-button-default', sm: 'ui-button-sm' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

type ButtonProps = Omit<ButtonPrimitive.Props, 'className'> & VariantProps<typeof buttonVariants> & { className?: string };

export const Button = ({ className, variant, size, type = 'button', ...props }: ButtonProps) => (
  <ButtonPrimitive data-slot="button" type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
);
