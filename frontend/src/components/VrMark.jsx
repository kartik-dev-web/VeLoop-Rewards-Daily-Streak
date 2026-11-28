/** Inline VR shield mark (stand-in until the official VELoop logo file is supplied). */
import { useId } from 'react';

export default function VrMark({ size = 40, title = 'VELoop Rewards' }) {
  const gid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 48 52" role="img" aria-label={title} focusable="false">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd75e" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path
        d="M24 3 43 9.5v14.2c0 12.2-8 21.2-19 25.3C13 44.9 5 35.9 5 23.7V9.5L24 3Z"
        fill="#1a1238"
        stroke={`url(#${gid})`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <text x="24" y="31" textAnchor="middle" fontSize="16" fontWeight="800" fontFamily="system-ui, sans-serif" fill={`url(#${gid})`}>
        VR
      </text>
    </svg>
  );
}
