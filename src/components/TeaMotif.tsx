import type { SVGProps } from 'react';

type MotifProps = SVGProps<SVGSVGElement> & {
  decorative?: boolean;
};

/** Decorative brand marks. Scalable, lightweight and safe without motion. */
export function BeeMotif({ decorative = true, className, ...props }: MotifProps) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={['tea-bee', className].filter(Boolean).join(' ')}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Golden tea bee'}
      {...props}
    >
      <g className="tea-bee-wings" stroke="#F1D9AF" strokeWidth="1.6" fill="#F8EDD9" fillOpacity=".9">
        <ellipse cx="28" cy="24" rx="11.5" ry="17" transform="rotate(-33 28 24)" />
        <ellipse cx="45" cy="24" rx="11.5" ry="17" transform="rotate(33 45 24)" />
      </g>
      <path d="M27 35c2-8 15-11 21-2 7 11-1 25-12 25-11 0-16-12-9-23Z" fill="#D7A552" stroke="#F9E4B9" strokeWidth="1.7"/>
      <path d="M30 34c-1 9 2 17 7 23M40 31c-1 7 2 17 8 20" stroke="#573143" strokeWidth="5" strokeLinecap="round"/>
      <path d="M24 34c-1-4-1-8 1-11M47 32c2-4 4-6 6-7" stroke="#F8E7C8" strokeWidth="1.9" strokeLinecap="round"/>
      <circle cx="31" cy="30" r="3.5" fill="#573143" />
      <path d="M34 57l-2 5" stroke="#F1D9AF" strokeWidth="2" strokeLinecap="round"/>
      <path d="M29 56c-2 3-4 4-7 4M43 56c3 2 5 3 8 2" stroke="#F1D9AF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function TeapotMotif({ decorative = true, className, ...props }: MotifProps) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={['tea-teapot', className].filter(Boolean).join(' ')}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Tea pot'}
      {...props}
    >
      <path d="M29 20c0-3 3-5 7-5s7 2 7 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M21 25c3-5 27-5 30 0" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 28h32l-3 23c-1 6-7 9-13 9s-12-3-13-9l-3-23Z" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M52 34c15-3 17 6 10 13-3 3-8 4-13 3M21 35c-8-1-10 3-14 1 3 10 8 13 15 12" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M29 46h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" opacity=".55" />
      <path d="M32 10c-2-3-1-5 1-7M42 10c-2-3-1-5 1-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="tea-steam" />
    </svg>
  );
}
