// Imagens enviadas pelo usuário: pixels para extrair paleta e papel de parede reduzido para caber no localStorage.
function load(file: Blob): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => (URL.revokeObjectURL(url), ok(img));
    img.onerror = () => (URL.revokeObjectURL(url), fail(new Error("Não consegui abrir essa imagem.")));
    img.src = url;
  });
}

function draw(img: HTMLImageElement, maxSide: number) {
  const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; // transparência vira branco (e branco é ignorado na extração)
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { c, g };
}

/** Pixels RGBA da imagem reduzida (≈160 px no maior lado): suficiente para achar as cores dominantes. */
export async function imagePixels(file: Blob) {
  const { c, g } = draw(await load(file), 160);
  return g.getImageData(0, 0, c.width, c.height).data;
}

/** Papel de parede como JPEG (lado maior 1600 px, qualidade 0,78 ≈ 150–300 KB). */
export async function wallpaperDataUrl(file: Blob) {
  const { c } = draw(await load(file), 1600);
  return c.toDataURL("image/jpeg", 0.78);
}
