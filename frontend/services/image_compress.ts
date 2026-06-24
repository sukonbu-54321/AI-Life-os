/**
 * HTML5 Canvas を用いて画像を最大800pxにリサイズし、
 * ファイルサイズが150KB以下になるようにクオリティを自動調整してJPEG形式で圧縮します。
 */
export async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        
        // 最大サイズを800pxに制限
        const maxDim = 800;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context could not be created"));
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        
        // クオリティを段階的に下げながら150KB（153,600バイト）以下になるまでループ圧縮
        let quality = 0.8;
        let dataUrl = "";
        let size = Infinity;
        
        while (size > 150 * 1024 && quality > 0.1) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
          // Base64エンコード文字列からおおよそのバイナリサイズを概算
          const base64Content = dataUrl.split(",")[1];
          size = Math.round((base64Content.length * 3) / 4);
          quality -= 0.1;
        }
        
        if (size > 150 * 1024) {
          console.warn("Could not compress image under 150KB. Current size: " + (size / 1024).toFixed(1) + "KB");
        }
        
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}
