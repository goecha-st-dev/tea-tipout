import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './card';

interface SectionCardProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}

export const SectionCard = ({
  title,
  description,
  icon: Icon,
  action,
  children,
}: SectionCardProps) => (
  <Card>
    <CardHeader>
      <div>
        <CardTitle>
          {Icon && <Icon className="inline-icon" aria-hidden="true" />}
          {title}
        </CardTitle>
        {description && <p>{description}</p>}
      </div>
      {action}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);
