// Ilustrasi kartu pilihan. Gerakannya aktif saat kartu induk ber-data-active="true" (lihat styles.css).
const FRAME = "w-full aspect-[7/6]";
const SKIN = "#F1C7A5";
const HAIR = "#3D2B22";
const GOLD = "#E5A93C";

type PersonProps = { x: number; y: number; scale?: number; shirt: string; hair: "short" | "bun" | "child" };

/** Sosok setengah badan; (x, y) adalah titik tengah bawah. */
function Person({ x, y, scale = 1, shirt, hair }: PersonProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-15 0v-9c0-10 6-15 15-15s15 5 15 15v9Z" fill={shirt} />
      <path d="M-5-24q5 6 10 0v-5H-5Z" fill={SKIN} />
      {hair === "bun" && <path d="M-12-34c0-10 5-15 12-15s12 5 12 15v9H-12Z" fill={HAIR} />}
      {hair === "bun" && <circle cy="-50" r="5" fill={HAIR} />}
      <circle cy="-35" r="10" fill={SKIN} />
      <path
        d={
          hair === "bun"
            ? "M-10-36c0-7 4-11 10-11s10 4 10 11c-6 0-11-2-13-6-1 3-3 5-7 6Z"
            : hair === "child"
              ? "M-10-36c0-7 4-11 10-11 2-3 6-3 7-1-2 0-3 1-3 2 4 2 6 5 6 10-5-1-9-3-11-5-2 3-5 5-9 5Z"
              : "M-10.5-35c-1-9 4-13 11-13s11 4 10 13c-2-3-3-5-4-7-4 3-10 3-15 2-1 1-2 3-2 5Z"
        }
        fill={HAIR}
      />
      <circle cx="-3.5" cy="-34" r="1.2" fill={HAIR} />
      <circle cx="3.5" cy="-34" r="1.2" fill={HAIR} />
      <path d="M-3.5-30q3.5 3 7 0" fill="none" stroke={HAIR} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

function Backdrop() {
  return (
    <>
      <rect width="140" height="120" rx="18" fill="var(--sand)" />
      <path d="M0 92c30-12 56-6 80-2s42 2 60-6v18a18 18 0 0 1-18 18H18A18 18 0 0 1 0 102Z" fill="var(--clay)" opacity="0.6" />
    </>
  );
}

export function CreateArt() {
  return (
    <svg viewBox="0 0 140 120" className={FRAME} aria-hidden="true">
      <Backdrop />
      <circle className="art-sun" cx="118" cy="22" r="9" fill={GOLD} />
      <g className="art-house">
        <rect x="86" y="24" width="9" height="20" rx="2" fill="var(--terra)" />
        <path d="M32 52 70 24l38 28v50H32Z" fill="var(--surface)" />
        <path d="M24 56 70 22l46 34" fill="none" stroke="var(--terra)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="70" cy="45" r="7" fill={GOLD} />
        <path d="M70 38v14M63 45h14" stroke="var(--surface)" strokeWidth="1.6" />
      </g>
      <g className="art-person-left"><Person x={47} y={108} shirt="var(--sage)" hair="short" /></g>
      <g className="art-person-right"><Person x={93} y={108} shirt="var(--terra)" hair="bun" /></g>
      <g className="art-person-new"><Person x={70} y={110} scale={0.76} shirt={GOLD} hair="child" /></g>
    </svg>
  );
}

export function JoinArt() {
  return (
    <svg viewBox="0 0 140 120" className={FRAME} aria-hidden="true">
      <Backdrop />
      <g className="art-person-left"><Person x={36} y={104} scale={0.95} shirt="var(--sage)" hair="bun" /></g>
      <g className="art-person-right"><Person x={104} y={104} scale={0.95} shirt={GOLD} hair="short" /></g>
      <g className="art-person-new"><Person x={70} y={110} scale={1.12} shirt="var(--terra)" hair="child" /></g>
      <g className="art-heart">
        <rect x="55" y="12" width="30" height="24" rx="10" fill="var(--surface)" />
        <path d="m65 35 5 6 5-6Z" fill="var(--surface)" />
        <path d="M70 31c-6-4-8-6-8-9a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 3-2 5-8 9Z" fill="var(--terra)" />
      </g>
    </svg>
  );
}
