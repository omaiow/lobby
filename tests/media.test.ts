import test from "node:test";
import assert from "node:assert/strict";
import { acceptsImage } from "../app/media-url";

test("the picker and cropper accept JPEG and PNG through the 5 MiB boundary", () => {
  const limit = 5 * 1024 * 1024;
  for (const type of ["image/jpeg", "image/png"]) {
    assert.equal(acceptsImage({ type, size: limit }), true);
    assert.equal(acceptsImage({ type, size: limit + 1 }), false);
    assert.equal(acceptsImage({ type, size: 0 }), false);
  }
});

test("unsupported file types stay out of the crop editor", () => {
  for (const type of ["image/svg+xml", "image/gif", "text/plain", ""]) {
    assert.equal(acceptsImage({ type, size: 512 }), false);
  }
});
