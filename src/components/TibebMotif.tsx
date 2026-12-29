import { useId } from 'react';

interface TibebBandProps {
  className?: string;
  height?: number;
}

/**
 * Rich multi-thread geometric woven border inspired by authentic Ethiopian
 * & Eritrean shemma tibeb looms — interlocking diamond crosses in highlands
 * emerald, burnished Aksumite gold, royal kaffa crimson, and deep teal-cobalt
 * silk threads woven across handspun raw ivory cotton.
 */
export function TibebBand({ className = '', height = 12 }: TibebBandProps) {
  const uid = useId().replace(/:/g, '');
  const patternId = `tibeb-loom-${uid}`;

  return (
    <div
      className={`w-full overflow-hidden leading-none shrink-0 ${className}`}
      style={{ height: `${height}px` }}
      aria-hidden="true"
    >
      <svg
        width="100%"
        height={height}
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block w-full h-full"
      >
        <defs>
          <pattern
            id={patternId}
            width="60"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            {/* Handspun ivory cotton ground */}
            <rect width="60" height="16" fill="#F8F2E4" />

            {/* Outer emerald & deep teal selvedge warp threads */}
            <line x1="0" y1="0.8" x2="60" y2="0.8" stroke="#0F5132" strokeWidth="1.6" />
            <line x1="0" y1="15.2" x2="60" y2="15.2" stroke="#0F5132" strokeWidth="1.6" />

            {/* Fine kaffa crimson guide threads */}
            <line x1="0" y1="2.4" x2="60" y2="2.4" stroke="#8F2D22" strokeWidth="0.7" />
            <line x1="0" y1="13.6" x2="60" y2="13.6" stroke="#8F2D22" strokeWidth="0.7" />

            {/* Burnished gold inner tracks */}
            <line x1="0" y1="3.6" x2="60" y2="3.6" stroke="#C69B42" strokeWidth="0.8" />
            <line x1="0" y1="12.4" x2="60" y2="12.4" stroke="#C69B42" strokeWidth="0.8" />

            {/* Primary interlocking emerald diamond */}
            <polygon points="5,8 15,3.2 25,8 15,12.8" fill="#0F5132" />
            <polygon points="9.2,8 15,5.1 20.8,8 15,10.9" fill="#C69B42" />
            <polygon points="12.2,8 15,6.5 17.8,8 15,9.5" fill="#8F2D22" />
            <circle cx="15" cy="8" r="0.9" fill="#FAF6EE" />

            {/* Connecting sapphire-teal woven knot */}
            <polygon points="26,8 30,5.2 34,8 30,10.8" fill="#1B4965" />
            <polygon points="28.3,8 30,6.8 31.7,8 30,9.2" fill="#C69B42" />

            {/* Secondary crimson-framed diamond */}
            <polygon points="35,8 45,3.2 55,8 45,12.8" fill="#8F2D22" />
            <polygon points="39.2,8 45,5.1 50.8,8 45,10.9" fill="#F8F2E4" />
            <polygon points="41.8,8 45,6.2 48.2,8 45,9.8" fill="#0F5132" />
            <circle cx="45" cy="8" r="0.9" fill="#C69B42" />

            {/* Edge wrap knots for seamless repeat */}
            <polygon points="-4,8 0,5.2 4,8 0,10.8" fill="#1B4965" />
            <polygon points="56,8 60,5.2 64,8 60,10.8" fill="#1B4965" />
            <polygon points="-1.7,8 0,6.8 1.7,8 0,9.2" fill="#C69B42" />
            <polygon points="58.3,8 60,6.8 61.7,8 60,9.2" fill="#C69B42" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

/**
 * Vertical woven tibeb selvedge rail for framing the outer studio viewport.
 */
export function TibebSideRail({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const patternId = `tibeb-rail-${uid}`;

  return (
    <div
      className={`pointer-events-none select-none w-[10px] shrink-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg width="10" height="100%" xmlns="http://www.w3.org/2000/svg" className="block w-[10px] h-full">
        <defs>
          <pattern id={patternId} width="10" height="36" patternUnits="userSpaceOnUse">
            <rect width="10" height="36" fill="#F5EDDC" />
            <line x1="0.8" y1="0" x2="0.8" y2="36" stroke="#0F5132" strokeWidth="1" />
            <line x1="9.2" y1="0" x2="9.2" y2="36" stroke="#0F5132" strokeWidth="1" />
            <polygon points="5,2 8,9 5,16 2,9" fill="#0F5132" />
            <polygon points="5,6 6.7,9 5,12 3.3,9" fill="#C69B42" />
            <polygon points="5,17 7.2,20 5,23 2.8,20" fill="#1B4965" />
            <polygon points="5,24 8,29.5 5,35 2,29.5" fill="#8F2D22" />
            <polygon points="5,27.5 6.5,29.5 5,31.5 3.5,29.5" fill="#F8F2E4" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}

/**
 * Official GIRMAIC Heritage & AI crest emblem rendered from the brand mark.
 */
export function GirmaicEmblem({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <img
      src="/girmaic-logo.jpg"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`rounded-md object-cover ring-1 ring-gold/60 shadow-xs bg-[#061A33] select-none ${className}`}
    />
  );
}

/**
 * Framed showcase version of the official GIRMAIC brand crest for hero panels
 * and prominent studio headers.
 */
export function GirmaicCrest({ className = 'h-20 w-20' }: { className?: string }) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-gold/70 bg-[#061A33] shadow-md ring-2 ring-[#FAF6EE]/80 ${className}`}
    >
      <img
        src="/girmaic-logo.jpg"
        alt="GIRMAIC Ethiopian Heritage Digital Art logo"
        draggable={false}
        className="h-full w-full object-cover select-none"
      />
    </div>
  );
}

/**
 * Compact woven divider line with multi-color Habesha diamond knots.
 */
export function TibebSectionRule({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-line-strong to-gold/60" />
      <svg width="56" height="12" viewBox="0 0 56 12" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="2,6 6,2.5 10,6 6,9.5" fill="#1B4965" />
        <polygon points="12,6 17,1.5 22,6 17,10.5" fill="#0F5132" />
        <polygon points="15.2,6 17,4.2 18.8,6 17,7.8" fill="#C69B42" />
        <polygon points="24,6 28,1 32,6 28,11" fill="#C69B42" />
        <polygon points="26.2,6 28,3.9 29.8,6 28,8.1" fill="#FAF6EE" />
        <polygon points="34,6 39,1.5 44,6 39,10.5" fill="#8F2D22" />
        <polygon points="37.2,6 39,4.2 40.8,6 39,7.8" fill="#C69B42" />
        <polygon points="46,6 50,2.5 54,6 50,9.5" fill="#1B4965" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-line-strong to-gold/60" />
    </div>
  );
}
