interface StageVisualProps {
  variant?: 'main' | 'sketch' | 'competition';
  className?: string;
}

export function StageVisual({
  variant = 'main',
  className = 'h-48 w-full',
}: StageVisualProps) {
  const accent =
    variant === 'sketch'
      ? '#FF9E2C'
      : variant === 'competition'
      ? '#60A5FA'
      : '#FFD000';

  return (
    <div
      className={`relative overflow-hidden bg-[#04073B] select-none ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id={`glow-${variant}`} cx="50%" cy="22%" r="65%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.85" />
            <stop offset="40%" stopColor="#1E3A8A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#030529" stopOpacity="0.98" />
          </radialGradient>
          <linearGradient id={`beam-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="50%" stopColor={accent} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#030529" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="400" height="260" fill="#030529" />
        <rect width="400" height="260" fill={`url(#glow-${variant})`} />

        {/* Stage lighting truss */}
        <line
          x1="40"
          y1="26"
          x2="360"
          y2="26"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="2"
        />
        <circle cx="110" cy="26" r="4" fill="#FFFFFF" fillOpacity="0.8" />
        <circle cx="200" cy="26" r="5" fill={accent} />
        <circle cx="290" cy="26" r="4" fill="#FFFFFF" fillOpacity="0.8" />

        {/* Spotlight beams */}
        <polygon
          points="110,26 40,240 165,240"
          fill={`url(#beam-${variant})`}
        />
        <polygon
          points="200,26 125,240 275,240"
          fill={`url(#beam-${variant})`}
        />
        <polygon
          points="290,26 235,240 360,240"
          fill={`url(#beam-${variant})`}
        />

        {/* Stage horizon & podium mic silhouette */}
        <ellipse
          cx="200"
          cy="195"
          rx="145"
          ry="18"
          fill={accent}
          fillOpacity="0.16"
        />
        <rect
          x="188"
          y="152"
          width="24"
          height="42"
          rx="3"
          fill="#06070C"
          fillOpacity="0.85"
        />
        <line
          x1="200"
          y1="132"
          x2="200"
          y2="152"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeOpacity="0.7"
        />
        <circle cx="200" cy="128" r="5" fill={accent} />

        {/* Audience silhouettes */}
        <path
          d="M0 260 L0 218 Q35 206 65 220 Q95 204 130 218 Q165 208 200 222 Q235 206 270 219 Q305 206 340 220 Q375 208 400 218 L400 260 Z"
          fill="#05060A"
          fillOpacity="0.92"
        />
      </svg>
    </div>
  );
}
