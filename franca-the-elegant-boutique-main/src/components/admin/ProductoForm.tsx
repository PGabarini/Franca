import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES } from "@/lib/products";
import {
  TALLES_DISPONIBLES, armarPayloadProducto, mensajeErrorProducto, slugify,
} from "@/lib/producto-schema";
import { categoriasQueryOptions } from "@/lib/categorias";
import { createAdminProduct, updateAdminProduct } from "@/server/admin.functions";
import { getAccessToken } from "@/lib/auth-headers";
import { ProductImagesManager } from "./ProductImagesManager";
import { IMAGE_ACCEPT, uploadProductImage } from "@/lib/upload";
import { resolveImg } from "@/lib/products";
import { Upload, X } from "lucide-react";

function ColoresEditor({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const addOne = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    const merged = [...value];
    for (const p of parts) {
      if (p.length > 60) continue;
      if (!merged.some((c) => c.toLowerCase() === p.toLowerCase())) merged.push(p);
      if (merged.length >= 20) break;
    }
    onChange(merged);
    setDraft("");
  };
  const remove = (idx: number) => onChange(value.filter((_, i) => i !== idx));
  return (
    <div className="grid gap-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((c, i) => (
            <span key={`${c}-${i}`} className="inline-flex items-center gap-1.5 min-h-8 pl-3 pr-1 border border-border bg-secondary/40 text-sm">
              {c}
              <button type="button" onClick={() => remove(i)} className="h-6 w-6 grid place-items-center hover:bg-secondary" aria-label={`Quitar ${c}`}>
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addOne(draft);
            } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
              remove(value.length - 1);
            }
          }}
          onBlur={() => draft.trim() && addOne(draft)}
          placeholder="Ej: Camel"
          maxLength={60}
          disabled={value.length >= 20}
        />
        <Button type="button" variant="outline" onClick={() => addOne(draft)} disabled={!draft.trim() || value.length >= 20}>
          Agregar
        </Button>
      </div>
    </div>
  );
}

export type ProductoFormValues = {
  id?: string;
  slug: string;
  nombre: string;
  descripcion: string;
  precio: number;
  costo: number | null;
  stock: number;
  imagen_url: string;
  categoria: string;
  talles: string[];
  color: string[];
  destacado: boolean;
  activo: boolean;
  talles_medidas: Record<string, string>;
};


const empty: ProductoFormValues = {
  slug: "", nombre: "", descripcion: "", precio: 0, costo: null, stock: 0,
  // Sin imagen ni categoría por defecto: antes quedaban "p1" (foto de ejemplo) y "Sweaters" si no se cambiaban.
  imagen_url: "", categoria: "", talles: [], color: [],
  destacado: false, activo: true, talles_medidas: {},
};

export function ProductoForm({ initial, mode }: { initial?: ProductoFormValues; mode: "create" | "edit" }) {
  const [v, setV] = useState<ProductoFormValues>(initial ?? empty);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();
  const createProduct = useServerFn(createAdminProduct);
  const updateProduct = useServerFn(updateAdminProduct);
  const { data: categoriasDb } = useQuery(categoriasQueryOptions());
  const categoriasOpts = (categoriasDb && categoriasDb.length > 0
    ? categoriasDb.map((c) => c.nombre)
    : CATEGORIES);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(file);
      setV((s) => ({ ...s, imagen_url: url }));
      toast.success("Imagen subida");
    } catch (err: any) {
      toast.error(err?.message ?? "Error al subir imagen");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const set = <K extends keyof ProductoFormValues>(k: K, val: ProductoFormValues[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const setNombre = (val: string) => {
    setV((s) => {
      const autoSlug = slugify(val);
      // Auto-actualizar slug si estaba vacío o coincidía con el slug auto del nombre anterior
      const next = { ...s, nombre: val };
      if (!s.slug || s.slug === slugify(s.nombre)) next.slug = autoSlug;
      return next;
    });
  };

  const toggleTalle = (t: string) =>
    set("talles", v.talles.includes(t) ? v.talles.filter((x) => x !== t) : [...v.talles, t]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = armarPayloadProducto(v);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setBusy(true);
    try {
      if (mode === "create") {
        await createProduct({ data: { product: r.payload, accessToken: await getAccessToken() } });
        toast.success("Producto creado");
      } else {
        await updateProduct({ data: { product: { ...r.payload, id: v.id! }, accessToken: await getAccessToken() } });
        toast.success("Producto actualizado");
      }
      navigate({ to: "/admin/productos" });
    } catch (err) {
      console.error("[ProductoForm] error:", err);
      toast.error(mensajeErrorProducto(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 max-w-3xl">
      <div className="grid gap-2">
        <Label htmlFor="nombre">Nombre</Label>
        <Input id="nombre" value={v.nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="slug">Slug (URL)</Label>
        <Input
          id="slug"
          value={v.slug}
          onChange={(e) => set("slug", e.target.value)}
          onBlur={(e) => set("slug", slugify(e.target.value))}
          placeholder="se-genera-desde-el-nombre"
        />
        <p className="text-xs text-muted-foreground">Se genera automáticamente desde el nombre. Solo minúsculas, números y guiones.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="descripcion">Descripción</Label>
        <Textarea id="descripcion" rows={4} value={v.descripcion} onChange={(e) => set("descripcion", e.target.value)} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="precio">Precio (ARS)</Label>
          <Input id="precio" type="number" inputMode="decimal" min={0} value={v.precio} onFocus={(e) => e.target.select()}
            onChange={(e) => set("precio", Number(e.target.value))} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="stock">Stock</Label>
          <Input id="stock" type="number" inputMode="numeric" min={0} value={v.stock} onFocus={(e) => e.target.select()}
            onChange={(e) => set("stock", Number(e.target.value))} />
        </div>
      </div>

      <div className="grid gap-2 border border-dashed border-border p-4 bg-secondary/20">
        <Label htmlFor="costo">Costo (interno · solo admin)</Label>
        <Input
          id="costo"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={v.costo ?? ""}
          onChange={(e) => set("costo", e.target.value === "" ? null : Number(e.target.value))}
          placeholder="Costo de la prenda"
        />
        <p className="text-xs text-muted-foreground">
          Este dato no se muestra en la tienda. Solo lo ven los administradores.
          {v.costo != null && v.costo > 0 && v.precio > 0 && (
            <> · Margen: {Math.round(((v.precio - v.costo) / v.precio) * 100)}%</>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-4">
        <div className="grid gap-2 content-start">
          <Label htmlFor="categoria">Categoría</Label>
          <select id="categoria" value={v.categoria}
            onChange={(e) => set("categoria", e.target.value)}
            className="h-10 px-3 border border-border bg-transparent text-sm">
            {!v.categoria && <option value="" disabled>Elegí una categoría…</option>}
            {!categoriasOpts.includes(v.categoria) && v.categoria && (
              <option value={v.categoria}>{v.categoria}</option>
            )}
            {categoriasOpts.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="grid gap-2 content-start">
          <Label htmlFor="color">Colores disponibles</Label>
          <ColoresEditor
            value={v.color}
            onChange={(next) => set("color", next)}
          />
          <p className="text-xs text-muted-foreground">Escribí un color y tocá Agregar (o Enter). Hasta 20 colores.</p>
        </div>
      </div>

      <div className="grid gap-2">
        <Label>Imagen principal</Label>
        <div className="flex items-start gap-4">
          <div className="w-28 h-32 bg-secondary/40 border border-border overflow-hidden shrink-0">
            {v.imagen_url ? (
              <img src={resolveImg(v.imagen_url)} alt="Vista previa" className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full grid place-items-center text-xs text-muted-foreground">Sin imagen</div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 flex-1 min-w-0">
            <label className="inline-flex">
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                className="hidden"
                onChange={handleFileChange}
                disabled={uploading}
              />
              <span className={`inline-flex items-center gap-2 h-10 px-4 border border-border cursor-pointer text-sm ${uploading ? "opacity-50 pointer-events-none" : "hover:bg-secondary/40"}`}>
                <Upload className="h-4 w-4" />
                {uploading ? "Subiendo…" : "Subir foto"}
              </span>
            </label>
            <Input
              id="imagen_url"
              value={v.imagen_url}
              onChange={(e) => set("imagen_url", e.target.value)}
              placeholder="o pegá una URL https://..."
            />
            <p className="text-xs text-muted-foreground">
              JPG, PNG, WEBP o AVIF. Si pesa más de 5MB se achica sola.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        <Label>Talles</Label>
        <div className="flex flex-wrap gap-2">
          {TALLES_DISPONIBLES.map((t) => {
            const active = v.talles.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleTalle(t)}
                className={`h-10 min-w-12 px-3 text-sm border ${active ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      {v.talles.length > 0 && (
        <div className="grid gap-3 border border-border p-4">
          <div>
            <Label>Guía de talles (medidas)</Label>
            <p className="text-xs text-muted-foreground mt-1">
              Para cada talle elegido, especificá las medidas reales (ej. "Pecho 50cm · Largo 65cm · Manga 60cm").
            </p>
          </div>
          <div className="grid gap-3">
            {v.talles.map((t) => (
              <div key={t} className="grid grid-cols-[2.75rem_minmax(0,1fr)] md:grid-cols-[60px_1fr] items-center gap-2 md:gap-3">
                <span className="text-sm font-medium">{t}</span>
                <Input
                  value={v.talles_medidas[t] ?? ""}
                  onChange={(e) =>
                    set("talles_medidas", { ...v.talles_medidas, [t]: e.target.value })
                  }
                  placeholder="Ej: Pecho 50cm · Largo 65cm · Manga 60cm"
                  maxLength={500}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-x-6 items-center">
        <label className="flex items-center gap-2 text-sm min-h-11 md:min-h-0">
          <input type="checkbox" className="h-5 w-5 md:h-4 md:w-4" checked={v.destacado} onChange={(e) => set("destacado", e.target.checked)} />
          Destacado
        </label>
        <label className="flex items-center gap-2 text-sm min-h-11 md:min-h-0">
          <input type="checkbox" className="h-5 w-5 md:h-4 md:w-4" checked={v.activo} onChange={(e) => set("activo", e.target.checked)} />
          Activo (visible en tienda)
        </label>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
        <Button type="submit" variant="hero" size="lg" disabled={busy}>
          {busy ? "Guardando…" : mode === "create" ? "Crear producto" : "Guardar cambios"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => navigate({ to: "/admin/productos" })}>
          Cancelar
        </Button>
      </div>

      {mode === "edit" && v.id ? (
        <ProductImagesManager productoId={v.id} />
      ) : (
        <div className="border-t border-border pt-6 mt-2">
          <h3 className="font-serif text-2xl">Galería de imágenes</h3>
          <p className="text-sm text-muted-foreground mt-2">
            Guardá el producto primero. Después vas a poder agregar más fotos (frente, espalda, detalles) desde la edición.
          </p>
        </div>
      )}
    </form>
  );
}

