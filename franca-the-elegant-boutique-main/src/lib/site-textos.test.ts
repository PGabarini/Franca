import { beforeEach, describe, expect, it, vi } from "vitest";

const select = vi.fn();
const upsert = vi.fn();
const from = vi.fn((_tabla: string) => ({ select, upsert }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

const {
  SITE_TEXTOS_DEFAULT, MAX_HERO_TITULO, MAX_HERO_SUBTITULO, MAX_FRASE_LOGIN,
  conPuntoFinal, fetchSiteTextos, fetchSiteTextosPublico, guardarSiteTextos,
} = await import("./site-textos");

beforeEach(() => {
  vi.clearAllMocks();
  upsert.mockResolvedValue({ error: null });
});

describe("conPuntoFinal", () => {
  it.each([
    ["Mates", "Mates."],
    ['Encontrá la respuesta a "no sé qué ponerme"', 'Encontrá la respuesta a "no sé qué ponerme".'],
    ["Ya tiene punto.", "Ya tiene punto."],
    ["¿Qué me pongo?", "¿Qué me pongo?"],
    ['"Vestir con calma."', '"Vestir con calma."'],
  ])("%s → %s", (frase, esperado) => expect(conPuntoFinal(frase)).toBe(esperado));
});

describe("leer los textos", () => {
  it("devuelve lo que hay en la base", async () => {
    select.mockResolvedValue({
      data: [
        { key: "hero_titulo", valor: "Hola" },
        { key: "hero_subtitulo", valor: "Chau" },
        { key: "auth_frase", valor: "Frase" },
      ],
      error: null,
    });
    expect(await fetchSiteTextos()).toEqual({ titulo: "Hola", subtitulo: "Chau", fraseLogin: "Frase" });
    expect(from).toHaveBeenCalledWith("site_textos");
  });

  it("usa el texto por defecto en lo que falte", async () => {
    select.mockResolvedValue({ data: [{ key: "auth_frase", valor: "Frase" }], error: null });
    expect(await fetchSiteTextos()).toEqual({ ...SITE_TEXTOS_DEFAULT, fraseLogin: "Frase" });
  });

  it("respeta subtítulo y frase vacíos, pero nunca deja el inicio sin título", async () => {
    select.mockResolvedValue({
      data: [
        { key: "hero_titulo", valor: " " },
        { key: "hero_subtitulo", valor: "" },
        { key: "auth_frase", valor: "" },
      ],
      error: null,
    });
    expect(await fetchSiteTextos()).toEqual({ titulo: SITE_TEXTOS_DEFAULT.titulo, subtitulo: "", fraseLogin: "" });
  });

  it("si la base falla, la tienda muestra los textos por defecto y el admin recibe el error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    select.mockResolvedValue({ data: null, error: { message: "relation does not exist" } });
    expect(await fetchSiteTextosPublico()).toEqual(SITE_TEXTOS_DEFAULT);
    await expect(fetchSiteTextos()).rejects.toMatchObject({ message: "relation does not exist" });
    log.mockRestore();
  });
});

describe("guardar los textos", () => {
  it("guarda los tres juntos, sin espacios ni saltos de línea de más", async () => {
    const r = await guardarSiteTextos({ titulo: "  Nuevo   título ", subtitulo: "una\nlínea", fraseLogin: '"Con comillas" ' });
    expect(r).toEqual({ titulo: "Nuevo título", subtitulo: "una línea", fraseLogin: '"Con comillas"' });
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith([
      { key: "hero_titulo", valor: "Nuevo título" },
      { key: "hero_subtitulo", valor: "una línea" },
      { key: "auth_frase", valor: '"Con comillas"' },
    ]);
  });

  it.each([
    ["título vacío", { titulo: "   " }, /título no puede quedar vacío/],
    ["título largo", { titulo: "a".repeat(MAX_HERO_TITULO + 1) }, /título puede tener hasta/],
    ["subtítulo largo", { subtitulo: "a".repeat(MAX_HERO_SUBTITULO + 1) }, /subtítulo puede tener hasta/],
    ["frase larga", { fraseLogin: "a".repeat(MAX_FRASE_LOGIN + 1) }, /frase del login puede tener hasta/],
  ])("rechaza %s sin tocar la base", async (_caso, cambio, mensaje) => {
    await expect(guardarSiteTextos({ ...SITE_TEXTOS_DEFAULT, ...cambio })).rejects.toThrow(mensaje);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("permite vaciar el subtítulo y la frase del login", async () => {
    await expect(guardarSiteTextos({ titulo: "T", subtitulo: "", fraseLogin: "" })).resolves.toBeTruthy();
  });

  it("avisa si la base rechaza el cambio", async () => {
    upsert.mockResolvedValue({ error: { message: "row-level security" } });
    await expect(guardarSiteTextos(SITE_TEXTOS_DEFAULT)).rejects.toMatchObject({ message: "row-level security" });
  });
});
