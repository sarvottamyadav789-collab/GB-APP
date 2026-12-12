export async function compressImageFile(
  file: File,
  mode: 'icon' | 'banner16x9'
): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        if (mode === 'icon') {
          const targetSize = 160;
          canvas.width = targetSize;
          canvas.height = targetSize;

          // Center square crop
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          const dataUrl = canvas.toDataURL('image/webp', 0.85);
          const finalUrl =
            dataUrl.length < 180000 ? dataUrl : canvas.toDataURL('image/jpeg', 0.72);
          resolve({
            dataUrl: finalUrl,
            sizeKb: Math.round((finalUrl.length * 0.75) / 1024),
          });
        } else {
          // 16:9 banner crop & resize (800 x 450)
          const targetW = 800;
          const targetH = 450;
          canvas.width = targetW;
          canvas.height = targetH;

          const targetRatio = 16 / 9;
          const srcRatio = img.width / img.height;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;

          if (srcRatio > targetRatio) {
            sw = img.height * targetRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / targetRatio;
            sy = (img.height - sh) / 2;
          }

          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

          let quality = 0.8;
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (dataUrl.length > 320000) {
            quality = 0.65;
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
          resolve({
            dataUrl,
            sizeKb: Math.round((dataUrl.length * 0.75) / 1024),
          });
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
