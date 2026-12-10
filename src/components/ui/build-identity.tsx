import { BUILD_INFO } from '@/config/build';
import './build-identity.css';

/** Small, theme-consistent identity on both entry and workflow screens. */
export function BuildIdentity() {
  return (
    <small className="build-identity no-print" data-environment={BUILD_INFO.environment}
      aria-label={`Environment: ${BUILD_INFO.label}; build ${BUILD_INFO.shortLabel}`}>
      <span>{BUILD_INFO.label}</span><span aria-hidden="true"> · </span>{BUILD_INFO.shortLabel}
    </small>
  );
}
