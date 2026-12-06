const ROT = "#d40000";

/** Drei Schläuche an einem Trichter. */
export function DreierTrichter() {
  return (
    <figure>
      <svg viewBox="0 0 320 220" role="img" aria-label="Dreier-Trichter: ein Trichter, drei Schläuche" className="mx-auto h-auto w-full max-w-xs text-white">
        <path d="M110 18 L210 18 L172 78 L148 78 Z" fill="#e9b23a" stroke="currentColor" strokeOpacity=".6" strokeWidth="2" />
        <rect x="104" y="12" width="112" height="9" rx="3" fill={ROT} />
        <rect x="148" y="78" width="24" height="14" fill={ROT} />
        {[[-70, 0], [0, 1], [70, 2]].map(([dx, i]) => (
          <g key={i}>
            <path d={`M160 92 C160 130 ${160 + dx} 130 ${160 + dx} 190`} fill="none" stroke="#e9b23a" strokeWidth="9" strokeLinecap="round" opacity=".9" />
            <path d={`M160 92 C160 130 ${160 + dx} 130 ${160 + dx} 190`} fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="11" strokeLinecap="round" />
            <circle cx={160 + dx} cy={200} r="12" fill={ROT} />
          </g>
        ))}
      </svg>
    </figure>
  );
}

