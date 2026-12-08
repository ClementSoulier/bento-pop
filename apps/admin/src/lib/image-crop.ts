/**
 * Conversion d'une zone de crop (en pixels source) vers un Blob carré
 * downscalé à `targetSize`. Garde le canvas en mémoire locale, ne touche
 * jamais le DOM rendu.
 *
 * Utilisé après `react-easy-crop` qui nous donne `croppedAreaPixels`.
 */
export type PixelCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CropOutput = {
  blob: Blob;
  /* Extension de fichier correspondante ('jpg', 'webp' ou 'png'). */
  extension: 'jpg' | 'webp' | 'png';
  /* MIME utilisé pour Storage upload. */
  contentType: string;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function cropToBlob(
  imageSrc: string,
  pixelCrop: PixelCrop,
  outWidth: number,
  outHeight: number,
  mime: 'image/jpeg' | 'image/webp' | 'image/png',
  quality: number,
): Promise<Blob> {
  const image = await loadImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context indisponible');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outWidth,
    outHeight,
  );
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('toBlob a renvoyé null'))),
      mime,
      quality,
    );
  });
}

export type CropOptions = {
  /* 'png' garde la transparence (les photos détourées des vignettes, D8 du
     chantier 43) ; sans perte, donc plus lourd : l'optimiseur du site le
     convertit à la lecture. */
  format?: 'jpeg' | 'webp' | 'png';
  /* Plus grande dimension finale en pixels (= largeur). Default 800 pour JPEG
     (legacy team), conseillé 600 pour WebP (assez pour avatars/covers). */
  targetSize?: number;
  /* Ratio largeur/hauteur du rendu. Default 1 (carré). Ex: 16/9 pour une
     miniature paysage. La hauteur finale = round(targetSize / aspect). */
  aspect?: number;
  /* 0..1. Default 0.9 pour JPEG, 0.82 pour WebP (équivalent visuel ≈ JPEG 0.92
     mais plus léger). */
  quality?: number;
};

/**
 * Helper unifié — crop carré + encodage selon le format demandé.
 * Default WebP 600px / 0.82 quality (sweet spot poids/qualité pour des miniatures).
 */
export async function cropToBlob_v2(
  imageSrc: string,
  pixelCrop: PixelCrop,
  options: CropOptions = {},
): Promise<CropOutput> {
  const format = options.format ?? 'webp';
  const targetSize = options.targetSize ?? (format === 'webp' ? 600 : 800);
  const aspect = options.aspect ?? 1;
  const quality = options.quality ?? (format === 'webp' ? 0.82 : 0.9);
  const mime = format === 'webp' ? 'image/webp' : format === 'png' ? 'image/png' : 'image/jpeg';
  const outHeight = Math.round(targetSize / aspect);
  const blob = await cropToBlob(imageSrc, pixelCrop, targetSize, outHeight, mime, quality);
  return {
    blob,
    extension: format === 'webp' ? 'webp' : format === 'png' ? 'png' : 'jpg',
    contentType: mime,
  };
}

/** Les huit octets qui ouvrent tout fichier PNG. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

/** Le fichier commence-t-il comme un PNG ? Son extension ne suffit pas. */
export function isPngSignature(bytes: ArrayLike<number>): boolean {
  return PNG_SIGNATURE.every((b, i) => bytes[i] === b);
}

/**
 * Au moins un pixel n'est pas tout à fait opaque : des pixels RVBA, l'alpha
 * en quatrième octet. Une photo détourée en a forcément autour du sujet.
 */
export function hasTransparentPixel(rgba: ArrayLike<number>): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if ((rgba[i] ?? 255) < 255) return true;
  }
  return false;
}

/** Le plus grand côté lu pour chercher la transparence : assez pour un détourage. */
const TRANSPARENCY_PROBE = 512;

/**
 * Une photo détourée (D8 du chantier 43) : un PNG, et de la transparence.
 * Vérifié dans le navigateur avant le recadrage, pour ne jamais ranger une
 * photo à fond plein dans une vignette. Rend le message du refus, ou `null`.
 */
export async function checkTransparentPng(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (file.type !== 'image/png' || !isPngSignature(head)) {
    return 'Une photo détourée se dépose en PNG transparent : ce fichier n’est pas un PNG.';
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, TRANSPARENCY_PROBE / Math.max(image.width, image.height, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'Le navigateur ne sait pas lire cette image.';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return hasTransparentPixel(data)
      ? null
      : 'Ce PNG n’a aucune transparence : détoure la photo avant de la déposer.';
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Helper legacy — JPEG uniquement. Conservé pour la section Team qui pousse
 * encore des JPEG dans le bucket team-photos. Nouveau code → cropToBlob_v2.
 */
export async function cropToJpegBlob(
  imageSrc: string,
  pixelCrop: PixelCrop,
  targetSize = 800,
  quality = 0.9,
): Promise<Blob> {
  return cropToBlob(imageSrc, pixelCrop, targetSize, targetSize, 'image/jpeg', quality);
}
