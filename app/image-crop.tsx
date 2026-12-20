"use client";

// Adapted from Kibo UI Image Crop (https://www.kibo-ui.com/r/image-crop.json).
// Keep Lobby's native dialog controls, file format and source-resolution stamp limits.
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { acceptsImage } from "./media-url";
import ReactCrop, {
  centerCrop,
  makeAspectCrop,
  type PercentCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

const centerAspectCrop = (width: number, height: number): PercentCrop =>
  centerCrop(
    makeAspectCrop(
      { unit: "%", width: Math.min(100, (100 * height) / width) },
      1,
      width,
      height,
    ),
    width,
    height,
  );

type ImageCropProps = {
  file: File;
  minPixels: number;
  onCrop: (file: File) => void;
  onCancel: () => void;
};

export function ImageCrop({
  file,
  minPixels,
  onCrop,
  onCancel,
}: ImageCropProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgSrc, setImgSrc] = useState("");
  const [crop, setCrop] = useState<PercentCrop>();
  const [initialCrop, setInitialCrop] = useState<PercentCrop>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function onImageLoad(e: SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (Math.min(w, h) < minPixels) {
      setError(`Stamp art needs at least ${minPixels} pixels on each side.`);
      return;
    }
    const newCrop = centerAspectCrop(w, h);
    setCrop(newCrop);
    setInitialCrop(newCrop);
  }
  const img = imgRef.current;
  const side = img ? Math.min(img.naturalWidth, img.naturalHeight) : 0;
  const maxZoom = Math.min(5, side / minPixels);
  const zoom = crop && initialCrop ? initialCrop.width / crop.width : 1;
  function handleChange(next: PercentCrop) {
    if (!initialCrop || maxZoom < 1) return;
    const ratio = Math.min(
      1,
      Math.max(1 / maxZoom, next.width / initialCrop.width),
    );
    const width = initialCrop.width * ratio,
      height = initialCrop.height * ratio;
    const x = Math.max(
      0,
      Math.min(100 - width, next.x + (next.width - width) / 2),
    );
    const y = Math.max(
      0,
      Math.min(100 - height, next.y + (next.height - height) / 2),
    );
    setCrop({ x, y, width, height, unit: "%" });
    setError("");
  }
  function setZoom(value: number) {
    if (!initialCrop || !crop) return;
    const width = initialCrop.width / value,
      height = initialCrop.height / value;
    handleChange({
      ...crop,
      width,
      height,
      x: crop.x + (crop.width - width) / 2,
      y: crop.y + (crop.height - height) / 2,
    });
  }
  function applyCrop() {
    if (!img || !crop || saving) return;
    const size = Math.min(
      side,
      Math.max(minPixels, Math.round((img.naturalWidth * crop.width) / 100)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(size, 1024);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Unable to crop this image.");
      return;
    }
    setSaving(true);
    const x = Math.min(
      img.naturalWidth - size,
      Math.round((img.naturalWidth * crop.x) / 100),
    );
    const y = Math.min(
      img.naturalHeight - size,
      Math.round((img.naturalHeight * crop.y) / 100),
    );
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, x, y, size, size, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!imgRef.current) return;
        if (!blob || !acceptsImage(blob)) {
          setSaving(false);
          setError("Could not save the crop. Try a smaller image.");
          return;
        }
        onCrop(new File([blob], file.name, { type: blob.type }));
      },
      file.type,
      0.94,
    );
  }

  return (
    <>
      <div className="crop-stage">
        {imgSrc && (
          <ReactCrop
            crop={crop}
            aspect={1}
            keepSelection
            ruleOfThirds
            disabled={!crop || saving}
            onChange={(_, percent) => handleChange(percent)}
          >
            <img
              alt="Crop preview"
              ref={imgRef}
              src={imgSrc}
              onLoad={onImageLoad}
              onError={() =>
                setError(
                  "Unable to open this image. Choose another JPG or PNG.",
                )
              }
            />
          </ReactCrop>
        )}
      </div>
      {crop && maxZoom > 1 && (
        <label>
          Zoom
          <input
            type="range"
            min="1"
            max={maxZoom}
            step="any"
            value={zoom}
            aria-valuetext={Math.round(zoom * 100) + "%"}
            disabled={saving}
            onChange={(e) => setZoom(e.currentTarget.valueAsNumber)}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          disabled={!initialCrop || saving}
          onClick={() => {
            setCrop(initialCrop);
            setError("");
          }}
        >
          Reset
        </button>
        <button type="button" disabled={!crop || saving} onClick={applyCrop}>
          {saving ? "Saving..." : "Use crop"}
        </button>
      </footer>
    </>
  );
}
