// Who is talking, at the top of the player (owner, 2026-12-09: "for Bishop Budde
// and Bishop Curry … a small circle at the top of the screen of the player with a
// white stroke around it, thin stroke, that shows their picture so you see who's
// talking. And maybe the border is pulsing a little bit").
//
// Only the shows listed here get one. The ring pulses while the audio plays and
// rests when it is paused; it holds still for anyone who asks for reduced motion.

/** `face` is where the face sits in the photo, so the circle can close in on it. */
const SPEAKERS: Record<string, { name: string; src: string; face: string }> = {
  "experiencing-jesus": { name: "Bishop Mariann Budde", src: "/podcast-art/budde.jpg", face: "50% 34%" },
  "way-of-love-curry": { name: "Bishop Michael Curry", src: "/podcast-art/curry.jpg", face: "47% 34%" },
};

const SIZE = 60;

export function SpeakerCircle({ showSlug, playing }: { showSlug: string; playing: boolean }) {
  const who = SPEAKERS[showSlug];
  if (!who) return null;
  return (
    <div style={{ position: "relative", width: SIZE, height: SIZE }}>
      <style>{`
        @keyframes speaker-pulse { 0% { transform: scale(1); opacity: 0.7; } 70%, 100% { transform: scale(1.22); opacity: 0; } }
        .speaker-pulse { animation: speaker-pulse 2.4s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) { .speaker-pulse { animation: none; opacity: 0; } }
      `}</style>
      {playing && (
        <span
          aria-hidden
          className="speaker-pulse"
          style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "1.5px solid #FFFFFF", pointerEvents: "none" }}
        />
      )}
      <div style={{ position: "absolute", inset: 0, borderRadius: "50%", overflow: "hidden", boxShadow: "0 2px 12px rgba(0,0,0,0.35)" }}>
        <img
          src={who.src}
          alt={who.name}
          style={{
            width: "100%", height: "100%", objectFit: "cover", display: "block",
            transformOrigin: who.face, transform: "translateY(16%) scale(1.8)",
          }}
        />
      </div>
      {/* The stroke sits above the photo, so the crop can never cover it. */}
      <span aria-hidden style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "1.5px solid #FFFFFF", pointerEvents: "none" }} />
    </div>
  );
}
