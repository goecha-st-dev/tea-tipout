import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import './dropdown-menu.css';

// Shadcn Base UI registry composition, using shared liquid-glass styles.
export function DropdownMenu(props: MenuPrimitive.Root.Props) {
  return <MenuPrimitive.Root {...props} />;
}
export function DropdownMenuTrigger(props: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}
export function DropdownMenuContent({ align = 'start', sideOffset = 6, className, ...props }:
  Omit<MenuPrimitive.Popup.Props, 'className'> &
  Pick<MenuPrimitive.Positioner.Props, 'align' | 'sideOffset'> & { className?: string }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner className="dropdown-menu-positioner" align={align} sideOffset={sideOffset}>
        <MenuPrimitive.Popup data-slot="dropdown-menu-content" className={cn('dropdown-menu-content', className)} {...props} />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}
export function DropdownMenuCheckboxItem({ className, children, ...props }:
  Omit<MenuPrimitive.CheckboxItem.Props, 'className'> & { className?: string }) {
  return (
    <MenuPrimitive.CheckboxItem data-slot="dropdown-menu-checkbox-item" className={cn('dropdown-menu-checkbox-item', className)} {...props}>
      <span className="dropdown-menu-checkbox-box" aria-hidden="true">
        <MenuPrimitive.CheckboxItemIndicator><Check size={14} strokeWidth={2.5} /></MenuPrimitive.CheckboxItemIndicator>
      </span>
      <span>{children}</span>
    </MenuPrimitive.CheckboxItem>
  );
}
