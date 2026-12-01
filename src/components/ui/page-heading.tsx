interface PageHeadingProps {
  title: string;
  eyebrow?: string;
  description?: string;
  level?: 1 | 2;
  eyebrowClassName?: string;
}

export const PageHeading = ({
  title,
  eyebrow,
  description,
  level = 2,
  eyebrowClassName = 'eyebrow',
}: PageHeadingProps) => {
  const Heading = level === 1 ? 'h1' : 'h2';

  return (
    <div>
      {eyebrow && <span className={eyebrowClassName}>{eyebrow}</span>}
      <Heading>{title}</Heading>
      {description && <p>{description}</p>}
    </div>
  );
};
