"use client";

import { memo, useEffect, useRef, useState, type PointerEvent } from "react";

import { fighters } from "./fighters";

export const stampHistory = [
  { title: "Weekly #12", date: "Nov 6, 2026", game: "Melee", art: "melee.png" },
  { title: "Netplay Night", date: "Nov 1, 2026", game: "Melee", art: "melee.png" },
  { title: "Tekken Tues", date: "Oct 27, 2026", game: "Tekken 8", art: "tekken-8.jpg" },
  { title: "Campus Clash", date: "Oct 18, 2026", game: "Valorant", art: "valorant.jpg" },
  { title: "Guild Scrims", date: "Oct 11, 2026", game: "MLBB", art: "mlbb.png" },
  { title: "Manila Melee 3", date: "Oct 4, 2026", game: "Melee", art: "melee.png" },
  ...fighters.map(({ label, art }, index) => ({
    title: label, game: label, art, date: `Sep ${30 - index * 4}, 2026`,
  })),
];

export const stamps = [
  { title: "Tekken 8", date: "Nov 6, 2026", art: "tekken-8.jpg" },
  { title: "Street Fighter 6", date: "Nov 1, 2026", art: "street-fighter-6.jpg" },
  { title: "Counter-Strike 2", date: "Oct 18, 2026", art: "counter-strike-2.png" },
];

type Point = { x: number; y: number };
type Fold = { direction: Point; depth: number };
type Pull = { id: number; origin: Point; toLocal: DOMMatrixReadOnly };

const flat = { direction: { x: -Math.SQRT1_2, y: Math.SQRT1_2 }, depth: 0 };

function clipPaper(corners: Point[], fold: Fold, crease: number, keepFront: boolean) {
  const polygon: Point[] = [];
  const { x, y } = fold.direction;

  for (const [index, point] of corners.entries()) {
    const next = corners[(index + 1) % corners.length];
    const distance = point.x * x + point.y * y - crease;
    const nextDistance = next.x * x + next.y * y - crease;
    const inside = keepFront ? distance >= 0 : distance <= 0;
    const nextInside = keepFront ? nextDistance >= 0 : nextDistance <= 0;
    if (inside) polygon.push(point);
    if (inside !== nextInside) {
      const fraction = distance / (distance - nextDistance);
      polygon.push({
        x: point.x + (next.x - point.x) * fraction,
        y: point.y + (next.y - point.y) * fraction,
      });
    }
  }

  return "polygon(" + polygon.map(({ x, y }) => x.toFixed(2) + "px " + y.toFixed(2) + "px").join(", ") + ")";
}

// Keep embedded cover logos outside the square crop.
const crops: Record<string, [string, string]> = {
  "tokon.jpg": ["tokon-hero.jpg", "67%"],
  "fatal.jpg": ["fatal.jpg", "center top"],
  "granblue.jpg": ["granblue-hero.png", "74%"],
  "kof.jpg": ["kof-hero.png", "center"],
  "mlbb.png": ["mlbb.png", "center 15%"],
};

export function stampArtwork(art: string, title: string) {
  if (art.startsWith("blob:") || art.startsWith("https://") || art.startsWith("http://localhost:") || art.startsWith("http://127.0.0.1:")) return { src: art };
  if (art === "melee.png") {
    const position = title === "Netplay Night" ? "55%" : ["Manila Melee 3", "Weekly #11"].includes(title) ? "76%" : "28%";
    return { src: "/lobby/melee-hero.png", style: { objectPosition: position } };
  }
  const [file, objectPosition] = crops[art] ?? [art, "center 40%"];
  return { src: `/lobby/${file}`, style: { objectPosition } };
}

export const Stamp = memo(function Stamp({ title, date, art }: (typeof stamps)[number]) {
  const [pressed, setPressed] = useState(false);
  const stamp = useRef<HTMLButtonElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const backing = useRef<HTMLSpanElement>(null);
  const fold = useRef<Fold>(flat);
  const pull = useRef<Pull | null>(null);
  const dragged = useRef(false);
  const releaseFrame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(releaseFrame.current), []);

  function paint(next: Fold) {
    const button = stamp.current;
    const paper = face.current;
    const flap = backing.current;
    if (!button || !paper || !flap) return;

    fold.current = next;
    button.toggleAttribute("data-peeling", next.depth > 0);
    if (next.depth === 0) {
      paper.style.removeProperty("clip-path");
      return;
    }

    const width = button.offsetWidth;
    const height = button.offsetHeight;
    const corners = [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }];
    const { x, y } = next.direction;
    const edge = Math.min(...corners.map((point) => point.x * x + point.y * y));
    const crease = edge + next.depth;

    paper.style.clipPath = clipPaper(corners, next, crease, true);
    flap.style.clipPath = clipPaper(corners, next, crease, false);
    // Reflect the backing across the crease and compress it slightly to suggest the curl.
    const curl = 1.85;
    flap.style.transform = "matrix(" + [
      1 - curl * x * x, -curl * x * y,
      -curl * x * y, 1 - curl * y * y,
      curl * crease * x, curl * crease * y,
    ].join(", ") + ")";
    const shadeAngle = Math.atan2(y, x) + Math.PI / 2;
    flap.style.background = "linear-gradient(" + shadeAngle + "rad, #d4c9ad, #f3eddc 72%, #b2a68c)";
  }

  function settle() {
    cancelAnimationFrame(releaseFrame.current);
    const from = fold.current;
    if (!from.depth || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(flat);
      return;
    }
    const start = performance.now();

    function frame(now: number) {
      const progress = Math.min(1, (now - start) / 240);
      paint({ direction: from.direction, depth: from.depth * (1 - progress) ** 3 });
      if (progress < 1) releaseFrame.current = requestAnimationFrame(frame);
    }

    releaseFrame.current = requestAnimationFrame(frame);
  }

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || pull.current) return;

    cancelAnimationFrame(releaseFrame.current);
    const button = event.currentTarget;
    const rotation = getComputedStyle(button).transform;
    pull.current = {
      id: event.pointerId,
      origin: { x: event.clientX, y: event.clientY },
      toLocal: new DOMMatrixReadOnly(rotation === "none" ? undefined : rotation).inverse(),
    };
    dragged.current = false;
    button.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const activePull = pull.current;
    if (!activePull || activePull.id !== event.pointerId) return;

    const point = activePull.toLocal.transformPoint(new DOMPoint(
      event.clientX - activePull.origin.x,
      event.clientY - activePull.origin.y,
      0,
      0,
    ));
    const distance = Math.hypot(point.x, point.y);
    if (!dragged.current) {
      if (distance < 4) return;
      dragged.current = true;
      setPressed(false);
    }
    if (!distance) {
      paint(flat);
      return;
    }

    paint({
      direction: { x: point.x / distance, y: point.y / distance },
      depth: Math.min(distance / 1.85, event.currentTarget.offsetWidth * 0.58),
    });
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    if (pull.current?.id !== event.pointerId) return;
    pull.current = null;
    if (dragged.current || (!pressed && fold.current.depth)) settle();
  }

  function toggle() {
    cancelAnimationFrame(releaseFrame.current);
    setPressed(!pressed);
    if (pressed) settle();
    else paint({ direction: flat.direction, depth: 32 });
  }

  return (
    <button
      ref={stamp}
      className="stamp"
      type="button"
      aria-label={`Peel ${title}, ${date}`}
      aria-pressed={pressed}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onClick={(event) => {
        if (event.detail === 0 || !dragged.current) toggle();
      }}
    >
      <span ref={face} className="stamp-face">
        <img className="stamp-art" {...stampArtwork(art, title)} alt="" width={76} height={76} draggable={false} />
      </span>
      <span ref={backing} className="stamp-fold" aria-hidden="true" />
    </button>
  );
});
