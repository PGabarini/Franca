/** Lado máximo al achicar una foto: de sobra para la ficha de producto y el inicio. */
const LADO_MAX = 2400;

/** Medidas finales respetando la proporción, sin agrandar nunca. */
export function medidasReducidas(ancho: number, alto: number, max = LADO_MAX) {
  const escala = Math.min(1, max / Math.max(ancho, alto));
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
}

/**
 * Achica una foto y la pasa a JPG en el navegador. Las fotos del celular suelen pesar
 * más que el máximo permitido y desde el teléfono no es fácil reducirlas.
 * Devuelve null si el navegador no puede procesarla.
 */
export async function reducirImagen(file: File): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { ancho, alto } = medidasReducidas(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // el JPG no tiene transparencia
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(bitmap, 0, 0, ancho, alto);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    if (!blob) return null;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch (err) {
    console.error("[reducirImagen]", err);
    return null;
  }
}
