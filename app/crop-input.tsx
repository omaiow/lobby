"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ImageCrop } from "./image-crop";
import { acceptedImageTypes, acceptsImage, imageRequirements, minStampPixels } from "./media-url";
import "./crop-input.css";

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
        accept={acceptedImageTypes.join(",")}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          if (!file) return;
          finish();
          if (!acceptsImage(file)) return finish(undefined, imageRequirements);
          setSource(file);
        }}
      />
      {ready && <small role="status">Crop ready</small>}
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
  finish: (file?: File) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="crop-editor"
      aria-labelledby="crop-title"
      aria-describedby="crop-help"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <h2 id="crop-title">
        Crop{" "}
        {name === "photo" ? "profile photo" : name === "art" ? "stamp" : "logo"}
      </h2>
      <p id="crop-help">
        Drag the square to move it. Resize with the corners or the zoom slider.
      </p>
      <ImageCrop
        file={file}
        minPixels={name === "art" ? minStampPixels : 1}
        onCrop={finish}
        onCancel={() => finish()}
      />
    </dialog>
  );
}
