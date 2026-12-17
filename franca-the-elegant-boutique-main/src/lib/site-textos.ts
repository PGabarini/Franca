import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export type SiteTextos = { titulo: string; subtitulo: string; fraseLogin: string };

/** Se usan si la base no responde o todavía no tiene el texto cargado. */
export const SITE_TEXTOS_DEFAULT: SiteTextos = {
  titulo: 'Encontrá la respuesta a "no sé qué ponerme"',
  subtitulo: "Básicos combinables y atemporales, hechos para durar.",
  fraseLogin: '"Vestir con calma. Comprar con intención."',
};

export const MAX_HERO_TITULO = 90;
export const MAX_HERO_SUBTITULO = 200;
export const MAX_FRASE_LOGIN = 140;

const unaLinea = z.string().transform((s) => s.replace(/\s+/g, " ").trim());

// El subtítulo y la frase del login pueden quedar vacíos: en ese caso no se muestran.
export const siteTextosSchema = z.object({
  titulo: unaLinea.pipe(
    z.string()
      .min(1, "El título no puede quedar vacío")
      .max(MAX_HERO_TITULO, `El título puede tener hasta ${MAX_HERO_TITULO} caracteres`),
  ),
  subtitulo: unaLinea.pipe(
    z.string().max(MAX_HERO_SUBTITULO, `El subtítulo puede tener hasta ${MAX_HERO_SUBTITULO} caracteres`),
  ),
  fraseLogin: unaLinea.pipe(
    z.string().max(MAX_FRASE_LOGIN, `La frase del login puede tener hasta ${MAX_FRASE_LOGIN} caracteres`),
  ),
});

/** Cierra la frase con un punto, salvo que ya termine en . ! ? o … (con o sin comillas). */
export const conPuntoFinal = (frase: string) => (/[.!?…]["'”’»)]*$/.test(frase) ? frase : `${frase}.`);

/** Lee los textos y falla si no puede (para el admin, que no debe editar sobre datos falsos). */
export async function fetchSiteTextos(): Promise<SiteTextos> {
  const { data, error } = await supabase.from("site_textos").select("key, valor");
  if (error) throw error;
  const valores = new Map((data ?? []).map((r) => [r.key, r.valor]));
  return {
    titulo: valores.get("hero_titulo")?.trim() || SITE_TEXTOS_DEFAULT.titulo,
    subtitulo: valores.get("hero_subtitulo") ?? SITE_TEXTOS_DEFAULT.subtitulo,
    fraseLogin: valores.get("auth_frase") ?? SITE_TEXTOS_DEFAULT.fraseLogin,
  };
}

/** Versión para la tienda: un problema con los textos nunca debe romper la página. */
export async function fetchSiteTextosPublico(): Promise<SiteTextos> {
  try {
    return await fetchSiteTextos();
  } catch (err) {
    console.error("[site_textos] se usan los textos por defecto:", err);
    return SITE_TEXTOS_DEFAULT;
  }
}

/** Valida y guarda los textos en una sola operación. Devuelve lo que quedó guardado. */
export async function guardarSiteTextos(input: SiteTextos): Promise<SiteTextos> {
  const r = siteTextosSchema.safeParse(input);
  if (!r.success) throw new Error(r.error.issues[0].message);
  const { error } = await supabase.from("site_textos").upsert([
    { key: "hero_titulo", valor: r.data.titulo },
    { key: "hero_subtitulo", valor: r.data.subtitulo },
    { key: "auth_frase", valor: r.data.fraseLogin },
  ]);
  if (error) throw error;
  return r.data;
}

export const SITE_TEXTOS_KEY = ["site_textos"] as const;

export const siteTextosQueryOptions = () =>
  queryOptions({ queryKey: [...SITE_TEXTOS_KEY, "publico"], queryFn: fetchSiteTextosPublico });

export const siteTextosAdminQueryOptions = () =>
  queryOptions({ queryKey: [...SITE_TEXTOS_KEY, "admin"], queryFn: fetchSiteTextos });
