import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import './section-card.css';

interface SectionCardProps {
  title: string;
  titleContent?: ReactNode;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}

export const SectionCard = ({
  title,
  titleContent,
  description,
  icon: Icon,
  action,
  children,
}: SectionCardProps) => (
  <Card>
    <CardHeader>
      <div>
        <CardTitle className={titleContent != null ? 'section-card-print-title' : undefined}>
          {Icon && <Icon className="inline-icon" aria-hidden="true" />}
          {title}
        </CardTitle>
        {titleContent != null && <div className="section-card-title-content no-print">{titleContent}</div>}
        {description && <p>{description}</p>}
      </div>
      {action}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);
