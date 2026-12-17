import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  SITE_TEXTOS_KEY, MAX_HERO_SUBTITULO, MAX_HERO_TITULO, MAX_FRASE_LOGIN,
  guardarSiteTextos, siteTextosAdminQueryOptions, type SiteTextos,
} from "@/lib/site-textos";

const mensajeError = (err: unknown) => {
  const msg = typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : "";
  if (/row-level security|permission|denied/i.test(msg)) return "Sin permiso. Tu sesión puede haber expirado o tu cuenta no es admin.";
  return msg || "Error al guardar";
};

export function SiteTextosSection() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery(siteTextosAdminQueryOptions());
  const [form, setForm] = useState<SiteTextos>({ titulo: "", subtitulo: "", fraseLogin: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const sinCambios =
    !!data && form.titulo === data.titulo && form.subtitulo === data.subtitulo && form.fraseLogin === data.fraseLogin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      setForm(await guardarSiteTextos(form));
      toast.success("Textos actualizados");
      await queryClient.invalidateQueries({ queryKey: SITE_TEXTOS_KEY });
    } catch (err) {
      toast.error(mensajeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="textos" className="mt-16 scroll-mt-24">
      <h2 className="font-serif text-3xl mb-2">Textos del sitio</h2>
      <p className="text-muted-foreground mb-8">Las frases que aparecen sobre la foto del inicio y sobre la del login.</p>
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin" />
      ) : isError || !data ? (
        <div className="border border-destructive/40 bg-destructive/5 p-6">
          <p className="text-sm">No se pudieron cargar los textos.</p>
          <Button type="button" variant="outline" onClick={() => refetch()} className="mt-4 rounded-none">Reintentar</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="hero-titulo" className="text-xs uppercase tracking-brand text-muted-foreground block mb-2">Título del inicio</label>
            <Input
              id="hero-titulo"
              value={form.titulo}
              maxLength={MAX_HERO_TITULO}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              className="bg-background border-border rounded-none"
            />
            <p className="text-xs text-muted-foreground mt-1">{form.titulo.length}/{MAX_HERO_TITULO} · También aparece en el pie de página.</p>
          </div>
          <div>
            <label htmlFor="hero-subtitulo" className="text-xs uppercase tracking-brand text-muted-foreground block mb-2">Subtítulo del inicio</label>
            <Textarea
              id="hero-subtitulo"
              value={form.subtitulo}
              maxLength={MAX_HERO_SUBTITULO}
              rows={2}
              onChange={(e) => setForm({ ...form, subtitulo: e.target.value })}
              className="bg-background border-border rounded-none"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {form.subtitulo.length}/{MAX_HERO_SUBTITULO} · Si lo dejás vacío, no se muestra.
            </p>
          </div>
          <div>
            <label htmlFor="frase-login" className="text-xs uppercase tracking-brand text-muted-foreground block mb-2">Frase del login</label>
            <Textarea
              id="frase-login"
              value={form.fraseLogin}
              maxLength={MAX_FRASE_LOGIN}
              rows={2}
              onChange={(e) => setForm({ ...form, fraseLogin: e.target.value })}
              className="bg-background border-border rounded-none"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {form.fraseLogin.length}/{MAX_FRASE_LOGIN} · Se ve en computadora, en iniciar sesión y crear cuenta. Si la dejás vacía, no se muestra.
            </p>
          </div>
          <Button type="submit" variant="hero" size="lg" disabled={saving || sinCambios}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar textos
          </Button>
        </form>
      )}
    </div>
  );
}
