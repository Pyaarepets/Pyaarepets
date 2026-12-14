import { afterEach, describe, expect, it, vi } from "vitest";
import { shrinkPhoto } from "@/lib/image";

const photo = (type = "image/png", size = 3_000_000) => {
  const file = new File(["x"], "coat.png", { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

describe("shrinkPhoto", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps GIFs and files it can't read", async () => {
    const gif = photo("image/gif");
    expect(await shrinkPhoto(gif)).toBe(gif);
    const png = photo();
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("bad image")));
    expect(await shrinkPhoto(png)).toBe(png);
  });

  it("makes a large photo a JPEG at most 1600 px wide or high", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 4000, height: 3000 }));
    const draw = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: draw, drawImage: draw } as never);
    let size: [number, number] = [0, 0];
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, done) {
      size = [this.width, this.height];
      done(new Blob(["small"], { type: "image/jpeg" }));
    });
    const result = await shrinkPhoto(photo());
    expect(size).toEqual([1600, 1200]);
    expect(result).toMatchObject({ name: "coat.jpg", type: "image/jpeg" });
  });
});
