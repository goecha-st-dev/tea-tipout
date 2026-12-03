import { CheckCircle2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import './save-celebration.css';

export function SaveCelebration() {
  return <div className="save-celebration no-print" role="status">
    <div className="save-celebration-confetti" aria-hidden="true">
      {Array.from({ length: 20 }, (_, i) => <span key={i} style={{
        '--piece-x': `${5 + (i * 37 % 90)}%`,
        '--piece-delay': `${i % 5 * 65}ms`,
        '--piece-drift': `${(i % 2 ? 1 : -1) * (18 + i * 4)}px`,
        '--piece-turn': `${(i % 2 ? 1 : -1) * (200 + i * 23)}deg`,
        '--piece-color': ['#702a43','#c99a42','#e1bd74'][i % 3],
      } as CSSProperties} />)}
    </div>
    <CheckCircle2 size={28} aria-hidden="true" />
    <div><strong>Service saved!</strong><small>Saved to this device. Export a backup for a portable copy.</small></div>
  </div>;
}
