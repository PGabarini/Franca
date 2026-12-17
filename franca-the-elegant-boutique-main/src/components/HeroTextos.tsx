import type { SiteTextos } from "@/lib/site-textos";

export function HeroTextos({ titulo, subtitulo }: Pick<SiteTextos, "titulo" | "subtitulo">) {
  return (
    <>
      <h1 className="font-serif text-5xl md:text-6xl lg:text-7xl leading-[1.02] mt-5 text-balance break-words text-cream">
        {titulo}
      </h1>
      {subtitulo && (
        <p className="mt-6 text-cream/90 leading-relaxed max-w-md text-sm md:text-base break-words">{subtitulo}</p>
      )}
    </>
  );
}
