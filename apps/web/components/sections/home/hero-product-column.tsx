import Image from "next/image";
import { images } from "@/lib/images";

type Cutout = (typeof images.home.heroProducts)[number];

/** Seconds: falling onto the sun, resting there, falling out (the next one falls in meanwhile). */
const DROP = 1;
const HOLD = 3;
const LEAVE = 1;
/** Seconds the sun shines at full strength after each landing (it then fades over 1.2s). */
const SHINE = 1.4;
const STEP = DROP + HOLD; // a new product lands every STEP seconds

/**
 * Hero product column: the logo's sun and mountains behind; each product falls in from the top like a
 * drop of water (speeding up, a small squash on landing, a ripple from the sun), rests on the
 * sun for HOLD seconds, then falls out of the bottom as the next one drops in. The top and bottom
 * edges fade out. Pure CSS: the keyframes are generated for the number of products, so adding a
 * product needs no other change. Visitors who prefer reduced motion see the first product resting
 * on the sun. From 1024px it sits beside the headline; on phones and tablets under the buttons.
 * Decorative only (hidden from screen readers).
 */
export function HeroProductColumn({ cutouts }: { cutouts: readonly Cutout[] }) {
  const n = cutouts.length;
  if (n === 0) return null;
  const cycle = n * STEP;
  const at = (seconds: number) => `${((seconds / cycle) * 100).toFixed(3)}%`;
  const name = `nn-drop-${n}`;
  const fall = "cubic-bezier(0.55, 0, 1, 0.45)"; // gravity: slow start, fast finish
  // The sun's shine repeats every landing (every STEP seconds), so its keyframes are in STEP time.
  const pct = (seconds: number) => `${Math.min(100, (seconds / STEP) * 100).toFixed(3)}%`;

  const css = `
@keyframes ${name} {
  0% { transform: translateY(-160%); opacity: 0; animation-timing-function: ${fall}; }
  ${at(DROP * 0.25)} { opacity: 1; }
  ${at(DROP)} { transform: translateY(0) scale(1.05, 0.93); opacity: 1; animation-timing-function: ease-out; }
  ${at(DROP + 0.35)} { transform: translateY(0) scale(1); }
  ${at(STEP)} { transform: translateY(0) scale(1); opacity: 1; animation-timing-function: ${fall}; }
  ${at(STEP + LEAVE)} { transform: translateY(160%) scale(0.97, 1.04); opacity: 0; }
  100% { transform: translateY(160%); opacity: 0; }
}
@keyframes nn-ripple {
  0% { transform: scale(0.94); opacity: 0.55; }
  35% { transform: scale(1.28); opacity: 0; }
  100% { transform: scale(1.28); opacity: 0; }
}
@keyframes nn-shine {
  0% { opacity: 0; }
  ${pct(0.35)} { opacity: var(--shine, 0.6); }
  ${pct(SHINE)} { opacity: var(--shine, 0.6); }
  ${pct(SHINE + 1.2)} { opacity: 0; }
  100% { opacity: 0; }
}
@keyframes nn-rays { to { transform: rotate(360deg); } }
.${name} { animation: ${name} ${cycle}s linear infinite both; }
.nn-ripple { animation: nn-ripple ${STEP}s ease-out infinite; }
.nn-shine { opacity: 0; animation: nn-shine ${STEP}s ease-in-out infinite; }
.nn-rays { animation: nn-rays 40s linear infinite; }
@media (prefers-reduced-motion: reduce) { .${name}, .nn-ripple, .nn-shine, .nn-rays { animation: none; } }
`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative -z-10 mx-auto h-[360px] w-[min(80vw,300px)] lg:absolute lg:top-4 lg:right-6 lg:mx-0 lg:h-[420px] lg:w-[290px] xl:h-[480px] xl:w-[340px]"
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {/* The logo's sun and mountains at half strength, wider than the column (sides fade out). Its
          base line is the products' floor: each product box is 80% of the column wide, centred,
          and the cut-outs stand on its bottom edge (24/800 padding), so the floor is 37.6% of the
          column width below the centre. The emblem is 165% wide and 560/1110 as tall (83.2% of the
          column width); its sun (43.4% of its width = 71.6% of the column) has its centre 45.9%
          down, which lands 7.4% of the column width above the centre. Percent margins are of the
          column width. The column sits behind the headline (-z-10), so nothing covers text.
          See public/images/hero/hero-emblem.svg. */}
      {/* Sun shine after each landing, behind the emblem: a warm halo and slowly turning rays
          (box 130% of the column; the sun's edge is 55% of its radius). Nothing shines below the
          ground: the floor is 45% of the column below the sun's centre, 84.6% down this box. */}
      <span className="nn-shine absolute top-1/2 left-1/2 -mt-[7.4%] block aspect-square w-[130%] -translate-x-1/2 -translate-y-1/2 [mask-image:linear-gradient(to_bottom,#000_76%,transparent_84.6%)]">
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_closest-side,rgba(255,226,160,0.55),rgba(248,206,120,0.25)_55%,transparent)]" />
        <span className="nn-rays absolute inset-0 rounded-full bg-[repeating-conic-gradient(rgba(248,206,120,0.35)_0deg_6deg,transparent_6deg_15deg)] [mask-image:radial-gradient(circle_closest-side,transparent_52%,#000_60%,transparent)] blur-[3px]" />
      </span>
      <span className="nn-ripple absolute top-1/2 left-1/2 -mt-[7.4%] block aspect-square w-[71.6%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#1f6b3a]/30" />
      <Image
        src={images.home.heroEmblem.src}
        width={images.home.heroEmblem.width}
        height={images.home.heroEmblem.height}
        alt=""
        priority
        className="absolute top-1/2 left-1/2 mt-[37.6%] block h-auto w-[165%] max-w-none -translate-x-1/2 -translate-y-full [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)] opacity-50"
      />
      {/* The same emblem shape in gold, lit from the sun (centre 49.95% across, 45.9% down; the
          sun's edge is at 94% of that point's distance to the top), so the sun turns gold and the
          nearby peaks catch the light. Shown with the shine. */}
      <span
        className="nn-shine absolute top-1/2 left-1/2 mt-[37.6%] block aspect-[1110/560] w-[165%] -translate-x-1/2 -translate-y-full bg-[radial-gradient(circle_closest-side_at_49.95%_45.9%,#ffe9b8,#f8d27e_70%,rgba(246,196,100,0.4)_100%,transparent_160%)] [mask-size:100%_100%] [mask-repeat:no-repeat]"
        // The gold sun peaks stronger (90%) than the halo and rays (60%), so it reads as warm light, not khaki.
        style={{ maskImage: `url(${images.home.heroEmblem.src})`, ["--shine" as string]: 0.9 }}
      />

      {/* Products fall through the column; the edges fade so they appear and vanish softly. */}
      <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_14%,#000_86%,transparent)]">
        {cutouts.map((cutout, i) => (
          <span
            key={cutout.src}
            // A square box, centred; the landing squash is anchored at the product's feet.
            className={`${name} absolute top-1/2 left-1/2 -mt-[40%] -ml-[40%] block aspect-square w-[80%] origin-[50%_97%]`}
            // Product 0 has just landed when the page opens; each next one lands STEP seconds later.
            style={{ animationDelay: `${i * STEP - DROP}s`, opacity: i === 0 ? 1 : 0 }}
          >
            <Image
              src={cutout.src}
              width={cutout.width}
              height={cutout.height}
              alt=""
              sizes="(min-width: 1280px) 272px, (min-width: 1024px) 232px, min(64vw, 240px)"
              // All load with the page: a waiting product sits outside the clipped column, so a
              // lazy image would only start loading as it drops in and land empty on live.
              // The later ones load at low priority so they don't hold up the first two.
              loading="eager"
              fetchPriority={i < 2 ? "auto" : "low"}
              className="block size-full object-contain"
            />
          </span>
        ))}
      </div>
    </div>
  );
}
