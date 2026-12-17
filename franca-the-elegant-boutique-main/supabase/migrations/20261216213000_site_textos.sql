-- Textos del sitio editables desde el admin (título y subtítulo del inicio, y frase del login).
-- Es solo agregado: no toca tablas existentes. Si falta una fila, la web usa el texto por defecto.

CREATE TABLE public.site_textos (
  key TEXT PRIMARY KEY,
  valor TEXT NOT NULL CHECK (char_length(valor) <= 500),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.site_textos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.site_textos FROM anon, authenticated;
GRANT SELECT ON public.site_textos TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_textos TO authenticated;

CREATE POLICY site_textos_public_read
  ON public.site_textos FOR SELECT
  USING (true);

CREATE POLICY site_textos_admin_insert
  ON public.site_textos FOR INSERT
  TO authenticated
  WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY site_textos_admin_update
  ON public.site_textos FOR UPDATE
  TO authenticated
  USING (private.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (private.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER trg_site_textos_updated
  BEFORE UPDATE ON public.site_textos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.site_textos (key, valor) VALUES
  ('hero_titulo', 'Encontrá la respuesta a "no sé qué ponerme"'),
  ('hero_subtitulo', 'Básicos combinables y atemporales, hechos para durar.'),
  ('auth_frase', '"Vestir con calma. Comprar con intención."');
