import { supabase } from "@/integrations/supabase/client";
import { reducirImagen } from "@/lib/image-resize";

const BUCKET = "productos";
const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Para el `accept` de los inputs. Al no incluir HEIC, el iPhone convierte la foto a JPG solo. */
export const IMAGE_ACCEPT = ALLOWED.join(",");

export async function uploadProductImage(original: File): Promise<string> {
  let file = original;
  if (!ALLOWED.includes(file.type)) {
    throw new Error(`Formato no soportado (${file.type || "desconocido"}). Usá JPG, PNG, WEBP o AVIF.`);
  }
  if (file.size > MAX_BYTES) file = (await reducirImagen(file)) ?? file;
  if (file.size > MAX_BYTES) {
    throw new Error("La imagen supera 5MB.");
  }
  
  const rawExt = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ext = rawExt || (file.type.split("/")[1] ?? "jpg");
  
  // SOLUCIÓN: Generador de ID único a prueba de fallos
  const uniqueId = Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  const path = `${uniqueId}.${ext}`;
  
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "31536000",
    upsert: false,
    contentType: file.type,
  });
  
  if (error) {
    console.error("[uploadProductImage] storage error", error);
    throw new Error(error.message || "No se pudo subir la imagen");
  }
  
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}