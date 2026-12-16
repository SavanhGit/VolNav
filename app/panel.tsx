import { ArrowLeft, ChevronDown, ChevronUp, X } from "lucide-react";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";

const sizes = ["compact", "half", "expanded"];

export default function Panel({
  kind,
  title,
  back,
  close,
  children,
}: {
  kind: string;
  title: ReactNode;
  back?: () => void;
  close: () => void;
  children: ReactNode;
}) {
  const adjustable = kind === "info" || kind === "route";
  const [level, setLevel] = useState(kind === "route" ? 0 : 1);
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; height: number } | null>(null);
  function resize(next: number) {
    if (panel.current) panel.current.style.removeProperty("--drag-height");
    body.current?.scrollTo(0, 0);
    setLevel(Math.max(0, Math.min(2, next)));
  }
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || !panel.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      y: e.clientY,
      height: panel.current.offsetHeight,
    };
    panel.current.dataset.dragging = "true";
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    panel.current?.style.setProperty(
      "--drag-height",
      `${start.height + start.y - e.clientY}px`,
    );
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    drag.current = null;
    if (panel.current) delete panel.current.dataset.dragging;
    const delta = start.y - e.clientY;
    const distance = Math.abs(delta);
    const steps =
      distance > window.innerHeight * 0.39 ? 2 : distance > 28 ? 1 : 0;
    resize(e.type === "pointerup" ? level + Math.sign(delta) * steps : level);
  }
  return (
    <section
      ref={panel}
      className={`surface panel ${kind}${adjustable ? " sheet" : ""}`}
      aria-label="Campus details"
      data-size={adjustable ? sizes[level] : undefined}
    >
      {adjustable && (
        <div
          className="grip"
          role="slider"
          tabIndex={0}
          aria-label="Panel height"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={level}
          aria-valuetext={sizes[level]}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
          onKeyDown={(e) => {
            const keys: Record<string, number> = {
              Home: 0,
              End: 2,
              ArrowUp: level + 1,
              ArrowRight: level + 1,
              ArrowDown: level - 1,
              ArrowLeft: level - 1,
            };
            if (keys[e.key] !== undefined) {
              e.preventDefault();
              resize(keys[e.key]);
            }
          }}
        />
      )}
      <div className="heading">
        {back && (
          <button title="Back" onClick={back}>
            <ArrowLeft size={20} />
          </button>
        )}
        <h2>{title}</h2>
        {adjustable && (
          <div className="size-controls">
            <button
              aria-label="Shrink panel"
              disabled={level === 0}
              onClick={() => resize(level - 1)}
            >
              <ChevronDown size={19} />
            </button>
            <button
              aria-label="Expand panel"
              disabled={level === 2}
              onClick={() => resize(level + 1)}
            >
              <ChevronUp size={19} />
            </button>
          </div>
        )}
        <button className="dismiss" title="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <div ref={body} className="panel-body">
        {children}
      </div>
    </section>
  );
}
