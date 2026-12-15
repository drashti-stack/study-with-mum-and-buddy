/** What Buddy wears, unlocked by the stars Kahaan has earned in total (spending never takes them away). */
export const BUDDY_LOOKS = [
  { stars: 50, key: "cap", name: "a red cap", emoji: "🧢" },
  { stars: 100, key: "shirt", name: "a super star shirt", emoji: "👕" },
  { stars: 200, key: "glasses", name: "cool sunglasses", emoji: "🕶️" },
  { stars: 300, key: "cape", name: "a hero cape", emoji: "🦸" },
  { stars: 500, key: "crown", name: "a golden crown", emoji: "👑" },
] as const;

type BuddyLook = (typeof BUDDY_LOOKS)[number]["key"];

export function buddyLooks(stars: number) {
  return new Set<BuddyLook>(BUDDY_LOOKS.filter((look) => stars >= look.stars).map((look) => look.key));
}

function starPoints(cx: number, cy: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + Math.cos(angle) * radius).toFixed(1)},${(cy + Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
}

/** Buddy. Pass `stars` (stars earned in total) to dress him in what he has unlocked. */
export function Buddy({ className = "h-36 w-28", stars = 0 }: { className?: string; stars?: number }) {
  const has = buddyLooks(stars);
  return (
    <svg viewBox="0 0 140 180" className={className} aria-hidden>
      {has.has("cape") ? <path d="M44 116L14 178h112L96 116z" fill="#8b5cf6" /> : null}
      <ellipse cx="30" cy="132" rx="16" ry="26" fill="#c48945" />
      <ellipse cx="110" cy="132" rx="16" ry="26" fill="#c48945" />
      <path d="M48 118h44c12 0 20 10 20 22v22c0 8-8 14-18 14H46c-10 0-18-6-18-14v-22c0-12 8-22 20-22z" fill={has.has("shirt") ? "#f59e0b" : "#5eb0ea"} />
      {has.has("shirt") ? <polygon points={starPoints(70, 146, 12)} fill="#fff3b0" /> : null}
      <circle cx="70" cy="74" r="40" fill="#ffd3b0" />
      <path d="M30 70c4-34 30-50 50-44 20 6 34 24 34 48-12-20-26-28-40-28-16 0-32 10-44 24z" fill="#7a4b2a" />
      {has.has("glasses") ? (
        <>
          <rect x="42" y="66" width="25" height="17" rx="7" fill="#1f2937" />
          <rect x="73" y="66" width="25" height="17" rx="7" fill="#1f2937" />
          <path d="M67 72h6" stroke="#1f2937" strokeWidth="3" />
          <path d="M47 70l6 0" stroke="#9ec9f5" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M78 70l6 0" stroke="#9ec9f5" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="55" cy="76" rx="7" ry="8" fill="#2c3a4a" />
          <ellipse cx="85" cy="76" rx="7" ry="8" fill="#2c3a4a" />
          <circle cx="57" cy="74" r="2.2" fill="#fff" />
          <circle cx="87" cy="74" r="2.2" fill="#fff" />
        </>
      )}
      <path d="M58 92c6 8 18 8 24 0" fill="none" stroke="#e4896a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="44" cy="88" r="5" fill="#ffb4a2" />
      <circle cx="96" cy="88" r="5" fill="#ffb4a2" />
      {has.has("crown") ? (
        <>
          <path d="M40 44L44 12l16 16 10-22 10 22 16-16 4 32z" fill="#ffd23f" stroke="#e0a800" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="70" cy="34" r="4" fill="#e8505b" />
        </>
      ) : has.has("cap") ? (
        <>
          <path d="M31 54c2-24 18-38 39-38s37 14 39 38z" fill="#e8505b" />
          <rect x="74" y="48" width="50" height="9" rx="4.5" fill="#c43c47" />
          <circle cx="70" cy="17" r="4" fill="#c43c47" />
        </>
      ) : null}
    </svg>
  );
}

export function Robot({ className = "h-28 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden>
      <rect x="56" y="8" width="8" height="16" rx="4" fill="#7dcec0" />
      <circle cx="60" cy="8" r="7" fill="#ffe08a" />
      <rect x="22" y="28" width="76" height="64" rx="28" fill="#7fe0d2" />
      <circle cx="46" cy="58" r="8" fill="#fff" />
      <circle cx="74" cy="58" r="8" fill="#fff" />
      <circle cx="46" cy="58" r="4" fill="#2c3a4a" />
      <circle cx="74" cy="58" r="4" fill="#2c3a4a" />
      <path d="M46 76h28" stroke="#1f7a68" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 92c8 28 22 42 42 42s34-14 42-42H18z" fill="#5eb0ea" />
      <circle cx="38" cy="112" r="6" fill="#fff1c2" />
      <circle cx="60" cy="118" r="6" fill="#fff" />
      <circle cx="82" cy="112" r="6" fill="#ffe4d4" />
    </svg>
  );
}

export function Starry({ className = "h-24 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <path
        d="M60 8l14 30 32 4-24 22 6 32-28-16-28 16 6-32L14 42l32-4z"
        fill="#ffe08a"
        stroke="#f6c453"
        strokeWidth="4"
      />
      <circle cx="48" cy="54" r="5" fill="#2c3a4a" />
      <circle cx="72" cy="54" r="5" fill="#2c3a4a" />
      <path d="M50 68c6 8 14 8 20 0" fill="none" stroke="#e4896a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="40" cy="64" r="4" fill="#ffb4a2" />
      <circle cx="80" cy="64" r="4" fill="#ffb4a2" />
    </svg>
  );
}

export function Booky({ className = "h-24 w-28" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" className={className} aria-hidden>
      <path d="M16 28c18-10 32-8 54 2v68c-22-10-36-12-54-2V28z" fill="#7eb6ea" />
      <path d="M124 28c-18-10-32-8-54 2v68c22-10 36-12 54-2V28z" fill="#f6a5c0" />
      <path d="M70 34v64" stroke="#fff" strokeWidth="4" />
      <circle cx="48" cy="58" r="5" fill="#2c3a4a" />
      <circle cx="92" cy="58" r="5" fill="#2c3a4a" />
      <path d="M58 74c8 8 16 8 24 0" fill="none" stroke="#e4896a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Sprout({ className = "h-28 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 150" className={className} aria-hidden>
      <ellipse cx="60" cy="132" rx="28" ry="12" fill="#d5f5ea" />
      <rect x="54" y="70" width="12" height="58" rx="6" fill="#3dae78" />
      <ellipse cx="40" cy="62" rx="24" ry="16" fill="#7dcec0" transform="rotate(-30 40 62)" />
      <ellipse cx="82" cy="58" rx="24" ry="16" fill="#5ec98a" transform="rotate(28 82 58)" />
      <circle cx="60" cy="46" r="22" fill="#ffe08a" />
      <circle cx="52" cy="44" r="3.5" fill="#2c3a4a" />
      <circle cx="68" cy="44" r="3.5" fill="#2c3a4a" />
      <path d="M54 54c4 4 8 4 12 0" fill="none" stroke="#e4896a" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function SubjectMascot({ name, className }: { name: string; className?: string }) {
  if (name.startsWith("Hindi")) return <Buddy className={className} />;
  if (name.startsWith("English")) return <Booky className={className} />;
  if (name === "EVS") return <Sprout className={className} />;
  if (name === "Maths") return <Robot className={className} />;
  if (name === "Gujarati") return <Starry className={className} />;
  return <Buddy className={className} />;
}
