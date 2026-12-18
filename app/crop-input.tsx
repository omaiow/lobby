"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./crop-input.css";

type Position = { x: number; y: number; zoom: number };
const center = { x: 0.5, y: 0.5, zoom: 1 };
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function CropInput({ name }: { name: "logo" | "art" | "photo" }) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<File>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  function finish(file?: File, message = "") {
    if (!input.current) return;
    const files = new DataTransfer();
    if (file) files.items.add(file);
    input.current.files = files.files;
    setSource(undefined);
    setReady(!!file);
    setError(message);
  }
  return (
    <>
      <input
        ref={input}
        name={name}
        type="file"
        accept="image/png,image/jpeg"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          finish();
          if (!file) return;
          if (
            !["image/png", "image/jpeg"].includes(file.type) ||
            file.size > 5242880
          )
            return finish(undefined, "Use a JPG or PNG up to 5 MB.");
          setSource(file);
        }}
      />
      {ready && <small>Crop ready</small>}
      {error && <small role="alert">{error}</small>}
      {source &&
        createPortal(
          <Editor file={source} name={name} finish={finish} />,
          document.body,
        )}
    </>
  );
}
function Editor({
  file,
  name,
  finish,
}: {
  file: File;
  name: string;
  finish: (file?: File, message?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap>();
  const [pos, setPos] = useState(center);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    pos: Position;
  } | null>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    let closed = false,
      loaded: ImageBitmap | undefined;
    createImageBitmap(file)
      .then((img) => {
        if (closed) {
          img.close();
          return;
        }
        loaded = img;
        if (name === "art" && Math.min(img.width, img.height) < 512)
          setError("Stamp art needs at least 512 pixels on each side.");
        else setBitmap(img);
      })
      .catch(() => {
        if (!closed)
          setError("Could not open this image. Try a different JPG or PNG.");
      });
    return () => {
      closed = true;
      loaded?.close();
      node.close();
    };
  }, [file, name]);
  const side = bitmap ? Math.min(bitmap.width, bitmap.height) : 0;
  const size = side / pos.zoom;
  const maxZoom = name === "art" ? Math.min(5, side / 512) : 5;
  useEffect(() => {
    if (!bitmap) return;
    const node = canvas.current!;
    node.width = node.height = Math.min(1024, side);
    const ctx = node.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      bitmap,
      (bitmap.width - size) * pos.x,
      (bitmap.height - size) * pos.y,
      size,
      size,
      0,
      0,
      node.width,
      node.height,
    );
  }, [bitmap, pos, size, side]);
  function save() {
    setSaving(true);
    canvas.current!.toBlob(
      (blob) => {
        if (!dialog.current) return;
        if (!blob || blob.size > 5242880) {
          setSaving(false);
          setError("The crop couldn't be saved. Try another image.");
          return;
        }
        finish(new File([blob], file.name, { type: blob.type }));
      },
      file.type,
      0.94,
    );
  }
  return (
    <dialog
      className="crop-editor"
      ref={dialog}
      aria-labelledby="crop-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) finish();
      }}
    >
      <h2 id="crop-title">
        Crop{" "}
        {name === "photo" ? "profile photo" : name === "art" ? "stamp" : "logo"}
      </h2>
      {error && <p role="alert">{error}</p>}
      {bitmap && (
        <>
          <p>Drag to reposition or use the sliders.</p>
          <canvas
            ref={canvas}
            aria-label="Crop preview"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                pos,
              };
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const ratio =
                size / e.currentTarget.getBoundingClientRect().width;
              setPos({
                ...d.pos,
                x:
                  bitmap.width > size
                    ? clamp(
                        d.pos.x -
                          ((e.clientX - d.x) * ratio) / (bitmap.width - size),
                      )
                    : 0.5,
                y:
                  bitmap.height > size
                    ? clamp(
                        d.pos.y -
                          ((e.clientY - d.y) * ratio) / (bitmap.height - size),
                      )
                    : 0.5,
              });
            }}
          />
          {(["zoom", "x", "y"] as const).map((key) => (
            <label key={key}>
              {{ zoom: "Zoom", x: "Horizontal", y: "Vertical" }[key]}
              <input
                type="range"
                min={key === "zoom" ? 1 : 0}
                max={key === "zoom" ? maxZoom : 1}
                step="any"
                value={pos[key]}
                disabled={
                  saving ||
                  (key === "zoom"
                    ? maxZoom <= 1
                    : (key === "x" ? bitmap.width : bitmap.height) <= size)
                }
                onChange={(e) =>
                  setPos({ ...pos, [key]: e.target.valueAsNumber })
                }
              />
            </label>
          ))}
        </>
      )}
      <footer>
        <button type="button" disabled={saving} onClick={() => finish()}>
          Cancel
        </button>
        <button
          type="button"
          disabled={!bitmap || saving}
          onClick={() => setPos(center)}
        >
          Reset
        </button>
        <button type="button" disabled={!bitmap || saving} onClick={save}>
          Use crop
        </button>
      </footer>
    </dialog>
  );
}
