import { beforeEach, describe, expect, it, vi } from "vitest";

const upload = vi.fn();
const reducirImagen = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/${p}` } }) }) } },
}));
vi.mock("@/lib/image-resize", async (original) => ({ ...(await original<object>()), reducirImagen }));

const { IMAGE_ACCEPT, uploadProductImage } = await import("./upload");
const { medidasReducidas } = await import("./image-resize");

const foto = (mb: number, nombre = "foto.png", type = "image/png") => {
  const f = new File(["x"], nombre, { type });
  Object.defineProperty(f, "size", { value: mb * 1024 * 1024 });
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  upload.mockResolvedValue({ error: null });
});

describe("uploadProductImage", () => {
  it("sube tal cual una foto liviana", async () => {
    const f = foto(1);
    expect(await uploadProductImage(f)).toMatch(/^https:\/\/x\/.+\.png$/);
    expect(reducirImagen).not.toHaveBeenCalled();
    expect(upload.mock.calls[0][1]).toBe(f);
  });

  it("achica sola una foto de celular que pasa los 5MB", async () => {
    const chica = foto(1, "foto.jpg", "image/jpeg");
    reducirImagen.mockResolvedValue(chica);
    expect(await uploadProductImage(foto(12))).toMatch(/\.jpg$/);
    expect(upload.mock.calls[0][1]).toBe(chica);
    expect(upload.mock.calls[0][2]).toMatchObject({ contentType: "image/jpeg" });
  });

  it("si no se puede achicar, avisa y no sube nada", async () => {
    reducirImagen.mockResolvedValue(null);
    await expect(uploadProductImage(foto(12))).rejects.toThrow("supera 5MB");
    expect(upload).not.toHaveBeenCalled();
  });

  it("no acepta HEIC, así el iPhone entrega la foto en JPG", async () => {
    expect(IMAGE_ACCEPT).toBe("image/jpeg,image/png,image/webp,image/avif");
    await expect(uploadProductImage(foto(1, "foto.heic", "image/heic"))).rejects.toThrow("Formato no soportado");
  });
});

describe("medidasReducidas", () => {
  it("respeta la proporción y nunca agranda", () => {
    expect(medidasReducidas(8000, 6000, 2400)).toEqual({ ancho: 2400, alto: 1800 });
    expect(medidasReducidas(3000, 6000, 2400)).toEqual({ ancho: 1200, alto: 2400 });
    expect(medidasReducidas(800, 600, 2400)).toEqual({ ancho: 800, alto: 600 });
  });
});
