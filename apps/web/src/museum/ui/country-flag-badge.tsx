'use client';

/**
 * Crisp cross-platform SVG Country & Region Flag Crest Badge.
 * Solves Windows Segoe UI's missing regional-indicator flag emoji support (where 🇨🇳 🇯🇵 rendered as plain "CN" "JP")
 * with vivid jewel-framed vector flags on every desktop & mobile OS.
 */
export function CountryFlagBadge({ code, size = 28 }: { code: string; size?: number }) {
  const c = code.toUpperCase();

  return (
    <span
      className="lm-flag-crest"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" width={size} height={size} className="lm-flag-svg">
        <defs>
          <clipPath id={`fc-${c}`}>
            <rect x="1" y="1" width="30" height="30" rx="8" />
          </clipPath>
        </defs>
        <g clipPath={`url(#fc-${c})`}>
          {c === 'WORLD' ? (
            <g>
              <rect width="32" height="32" fill="#0d2b52" />
              <circle cx="16" cy="16" r="10.5" fill="#1769b8" stroke="#7ce8ff" strokeWidth="1.2" />
              <path d="M12 9c2 2 1 5 3 6s4 1 5 4-2 5-4 5-4-3-6-5 0-8 2-10z" fill="#5ce8b5" />
              <ellipse cx="16" cy="16" rx="10.5" ry="4.5" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.9" />
            </g>
          ) : c === 'CN' || c === 'TW' ? (
            <g>
              <rect width="32" height="32" fill="#de2910" />
              <polygon points="8.5,6.2 9.8,10.1 13.9,10.1 10.6,12.5 11.8,16.4 8.5,14 5.2,16.4 6.4,12.5 3.1,10.1 7.2,10.1" fill="#ffde00" />
              <circle cx="16.4" cy="6.2" r="1.15" fill="#ffde00" />
              <circle cx="18.6" cy="8.9" r="1.15" fill="#ffde00" />
              <circle cx="18.5" cy="12.4" r="1.15" fill="#ffde00" />
              <circle cx="16.2" cy="15.1" r="1.15" fill="#ffde00" />
            </g>
          ) : c === 'HK' ? (
            <g>
              <rect width="32" height="32" fill="#de2910" />
              {[0, 72, 144, 216, 288].map((deg) => (
                <ellipse
                  key={deg}
                  cx="16"
                  cy="11.4"
                  rx="2.3"
                  ry="4.6"
                  fill="#ffffff"
                  transform={`rotate(${deg} 16 16)`}
                />
              ))}
              <circle cx="16" cy="16" r="2.1" fill="#de2910" />
            </g>
          ) : c === 'MO' ? (
            <g>
              <rect width="32" height="32" fill="#00785e" />
              <path d="M9 19 Q16 11 23 19 Q16 22 9 19 Z" fill="#ffffff" />
              <circle cx="16" cy="9.5" r="1.5" fill="#ffd633" />
              <circle cx="11.5" cy="11.5" r="1.1" fill="#ffd633" />
              <circle cx="20.5" cy="11.5" r="1.1" fill="#ffd633" />
              <line x1="7" y1="23.5" x2="25" y2="23.5" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ) : c === 'JP' ? (
            <g>
              <rect width="32" height="32" fill="#f8f9fc" />
              <circle cx="16" cy="16" r="7.2" fill="#bc002d" />
            </g>
          ) : c === 'KR' ? (
            <g>
              <rect width="32" height="32" fill="#f8f9fc" />
              <path d="M9.5 16 A6.5 6.5 0 0 1 22.5 16 Z" fill="#cd2e3a" />
              <path d="M9.5 16 A6.5 6.5 0 0 0 22.5 16 Z" fill="#0047a0" />
              <circle cx="12.75" cy="16" r="3.25" fill="#cd2e3a" />
              <circle cx="19.25" cy="16" r="3.25" fill="#0047a0" />
            </g>
          ) : c === 'TH' ? (
            <g>
              <rect width="32" height="32" fill="#a51931" />
              <rect y="5.5" width="32" height="21" fill="#f4f5f8" />
              <rect y="10.5" width="32" height="11" fill="#2d2a4a" />
            </g>
          ) : c === 'SG' ? (
            <g>
              <rect width="32" height="16" fill="#ef3340" />
              <rect y="16" width="32" height="16" fill="#ffffff" />
              <circle cx="10.5" cy="8.5" r="4.5" fill="#ffffff" />
              <circle cx="12.2" cy="8.5" r="4.1" fill="#ef3340" />
              <circle cx="14.5" cy="8.5" r="1.1" fill="#ffffff" />
            </g>
          ) : c === 'MY' ? (
            <g>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect key={i} y={i * 4} width="32" height="4" fill={i % 2 === 0 ? '#cc0001' : '#ffffff'} />
              ))}
              <rect width="16" height="16" fill="#010066" />
              <circle cx="7.5" cy="8" r="4.2" fill="#ffcc00" />
              <circle cx="9.1" cy="8" r="3.6" fill="#010066" />
              <circle cx="11.8" cy="8" r="1.7" fill="#ffcc00" />
            </g>
          ) : c === 'ID' ? (
            <g>
              <rect width="32" height="16" fill="#ce1126" />
              <rect y="16" width="32" height="16" fill="#ffffff" />
            </g>
          ) : c === 'MV' ? (
            <g>
              <rect width="32" height="32" fill="#d21034" />
              <rect x="6" y="7" width="20" height="18" rx="2" fill="#007e3a" />
              <circle cx="17" cy="16" r="4.5" fill="#ffffff" />
              <circle cx="18.8" cy="16" r="4.2" fill="#007e3a" />
            </g>
          ) : c === 'VN' ? (
            <g>
              <rect width="32" height="32" fill="#da251d" />
              <polygon points="16,7.5 18.2,13.8 24.8,13.8 19.5,17.7 21.5,24 16,20.2 10.5,24 12.5,17.7 7.2,13.8 13.8,13.8" fill="#ffff00" />
            </g>
          ) : c === 'FR' ? (
            <g>
              <rect width="10.7" height="32" fill="#002395" />
              <rect x="10.7" width="10.7" height="32" fill="#ffffff" />
              <rect x="21.3" width="10.7" height="32" fill="#ed2939" />
            </g>
          ) : c === 'IT' ? (
            <g>
              <rect width="10.7" height="32" fill="#009246" />
              <rect x="10.7" width="10.7" height="32" fill="#ffffff" />
              <rect x="21.3" width="10.7" height="32" fill="#ce2b37" />
            </g>
          ) : c === 'GB' ? (
            <g>
              <rect width="32" height="32" fill="#012169" />
              <path d="M0,0 L32,32 M32,0 L0,32" stroke="#ffffff" strokeWidth="5.2" />
              <path d="M0,0 L32,32 M32,0 L0,32" stroke="#c8102e" strokeWidth="2.6" />
              <path d="M16,0 V32 M0,16 H32" stroke="#ffffff" strokeWidth="8.5" />
              <path d="M16,0 V32 M0,16 H32" stroke="#c8102e" strokeWidth="5" />
            </g>
          ) : c === 'CH' ? (
            <g>
              <rect width="32" height="32" fill="#da291c" />
              <rect x="13" y="7" width="6" height="18" rx="1" fill="#ffffff" />
              <rect x="7" y="13" width="18" height="6" rx="1" fill="#ffffff" />
            </g>
          ) : c === 'IS' ? (
            <g>
              <rect width="32" height="32" fill="#02529c" />
              <rect x="9" width="6" height="32" fill="#ffffff" />
              <rect y="13" width="32" height="6" fill="#ffffff" />
              <rect x="10.5" width="3" height="32" fill="#dc1e35" />
              <rect y="14.5" width="32" height="3" fill="#dc1e35" />
            </g>
          ) : c === 'NO' ? (
            <g>
              <rect width="32" height="32" fill="#ba0c2f" />
              <rect x="9" width="6" height="32" fill="#ffffff" />
              <rect y="13" width="32" height="6" fill="#ffffff" />
              <rect x="10.5" width="3" height="32" fill="#00205b" />
              <rect y="14.5" width="32" height="3" fill="#00205b" />
            </g>
          ) : c === 'ES' ? (
            <g>
              <rect width="32" height="32" fill="#aa151b" />
              <rect y="8" width="32" height="16" fill="#f1bf00" />
              <circle cx="10.5" cy="16" r="3.2" fill="#aa151b" />
            </g>
          ) : c === 'GR' ? (
            <g>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <rect key={i} y={i * 3.56} width="32" height="3.6" fill={i % 2 === 0 ? '#0d5eaf' : '#ffffff'} />
              ))}
              <rect width="15" height="15" fill="#0d5eaf" />
              <rect x="6" width="3" height="15" fill="#ffffff" />
              <rect y="6" width="15" height="3" fill="#ffffff" />
            </g>
          ) : c === 'AT' ? (
            <g>
              <rect width="32" height="10.7" fill="#ed2939" />
              <rect y="10.7" width="32" height="10.7" fill="#ffffff" />
              <rect y="21.3" width="32" height="10.7" fill="#ed2939" />
            </g>
          ) : c === 'CZ' ? (
            <g>
              <rect width="32" height="16" fill="#ffffff" />
              <rect y="16" width="32" height="16" fill="#d7141a" />
              <polygon points="0,0 16,16 0,32" fill="#11457e" />
            </g>
          ) : c === 'NL' ? (
            <g>
              <rect width="32" height="10.7" fill="#ae1c28" />
              <rect y="10.7" width="32" height="10.7" fill="#ffffff" />
              <rect y="21.3" width="32" height="10.7" fill="#21468b" />
            </g>
          ) : c === 'DE' ? (
            <g>
              <rect width="32" height="10.7" fill="#141414" />
              <rect y="10.7" width="32" height="10.7" fill="#dd0000" />
              <rect y="21.3" width="32" height="10.7" fill="#ffce00" />
            </g>
          ) : c === 'PT' ? (
            <g>
              <rect width="12.5" height="32" fill="#006600" />
              <rect x="12.5" width="19.5" height="32" fill="#ff0000" />
              <circle cx="12.5" cy="16" r="4.5" fill="#ffcc00" stroke="#ffffff" strokeWidth="1" />
            </g>
          ) : c === 'US' ? (
            <g>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect key={i} y={i * 4} width="32" height="4" fill={i % 2 === 0 ? '#b22234' : '#ffffff'} />
              ))}
              <rect width="15" height="16" fill="#3c3b6e" />
              <circle cx="5" cy="5.5" r="1.1" fill="#ffffff" />
              <circle cx="10" cy="5.5" r="1.1" fill="#ffffff" />
              <circle cx="7.5" cy="9.5" r="1.1" fill="#ffffff" />
              <circle cx="5" cy="13" r="1.1" fill="#ffffff" />
              <circle cx="10" cy="13" r="1.1" fill="#ffffff" />
            </g>
          ) : c === 'CA' ? (
            <g>
              <rect width="8" height="32" fill="#ff0000" />
              <rect x="8" width="16" height="32" fill="#ffffff" />
              <rect x="24" width="8" height="32" fill="#ff0000" />
              <polygon points="16,8 18.2,13.5 22,13.5 19,17 20,22 16,19.5 12,22 13,17 10,13.5 13.8,13.5" fill="#ff0000" />
            </g>
          ) : c === 'AU' || c === 'NZ' ? (
            <g>
              <rect width="32" height="32" fill="#00247d" />
              <path d="M0,0 L15,15 M15,0 L0,15" stroke="#ffffff" strokeWidth="2.8" />
              <path d="M7.5,0 V15 M0,7.5 H15" stroke="#cc142b" strokeWidth="3" />
              <circle cx="23" cy="9" r="1.6" fill={c === 'NZ' ? '#cc142b' : '#ffffff'} stroke="#ffffff" strokeWidth="0.6" />
              <circle cx="26" cy="16" r="1.6" fill={c === 'NZ' ? '#cc142b' : '#ffffff'} stroke="#ffffff" strokeWidth="0.6" />
              <circle cx="22" cy="23" r="1.8" fill={c === 'NZ' ? '#cc142b' : '#ffffff'} stroke="#ffffff" strokeWidth="0.6" />
              <circle cx="10" cy="23" r="2.2" fill="#ffffff" />
            </g>
          ) : c === 'TR' ? (
            <g>
              <rect width="32" height="32" fill="#e30a17" />
              <circle cx="13.5" cy="16" r="6" fill="#ffffff" />
              <circle cx="15.3" cy="16" r="4.8" fill="#e30a17" />
              <polygon points="21,13 22,15.4 24.5,15.4 22.5,16.9 23.2,19.3 21,17.8 18.8,19.3 19.5,16.9 17.5,15.4 20,15.4" fill="#ffffff" />
            </g>
          ) : c === 'EG' ? (
            <g>
              <rect width="32" height="10.7" fill="#ce1126" />
              <rect y="10.7" width="32" height="10.7" fill="#ffffff" />
              <rect y="21.3" width="32" height="10.7" fill="#111111" />
              <circle cx="16" cy="16" r="2.6" fill="#c09300" />
            </g>
          ) : c === 'AE' ? (
            <g>
              <rect x="8.5" width="23.5" height="10.7" fill="#00732f" />
              <rect x="8.5" y="10.7" width="23.5" height="10.7" fill="#ffffff" />
              <rect x="8.5" y="21.3" width="23.5" height="10.7" fill="#111111" />
              <rect width="8.5" height="32" fill="#ff0000" />
            </g>
          ) : c === 'PE' ? (
            <g>
              <rect width="10.7" height="32" fill="#d91023" />
              <rect x="10.7" width="10.7" height="32" fill="#ffffff" />
              <rect x="21.3" width="10.7" height="32" fill="#d91023" />
            </g>
          ) : c === 'MA' ? (
            <g>
              <rect width="32" height="32" fill="#c1272d" />
              <polygon
                points="16,9 18,15.2 24.4,15.2 19.2,18.9 21.2,25 16,21.2 10.8,25 12.8,18.9 7.6,15.2 14,15.2"
                fill="none"
                stroke="#006233"
                strokeWidth="1.8"
              />
            </g>
          ) : (
            <g>
              <rect width="32" height="32" fill="#1e3a5f" />
              <text x="16" y="20" textAnchor="middle" fill="#ffd573" fontSize="11" fontWeight="700">
                {c.slice(0, 2)}
              </text>
            </g>
          )}
        </g>
        <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      </svg>
    </span>
  );
}
