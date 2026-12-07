import { jsPDF } from 'jspdf';

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

// Re-encode image through HTML5 Canvas -> completely strips EXIF, GPS, camera model, timestamps
export async function convertOrStripImageBlob(blob, { format = 'image/jpeg', quality = 0.92, fileName = 'image' } = {}) {
  const img = await loadImageFromBlob(blob);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не удалось обработать изображение в этом браузере');
  if (format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, format, quality));
  if (!outBlob || outBlob.type !== format) throw new Error('Этот формат изображения не поддерживается браузером');
  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  const base = fileName.replace(/\.[^.]+$/, '');
  return new File([outBlob], `${base}.${ext}`, { type: format });
}

// Assemble 1..N images/scans into a single crisp multi-page PDF document
export async function buildPdfFromImageFiles(files, outputName = 'Документ.pdf') {
  if (!files?.length) throw new Error('Выберите хотя бы одно изображение');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 8;

  for (let i = 0; i < files.length; i++) {
    const img = await loadImageFromBlob(files[i]);
    const canvas = document.createElement('canvas');
    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);

    if (i > 0) pdf.addPage();
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
    const drawW = canvas.width * ratio;
    const drawH = canvas.height * ratio;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;
    pdf.addImage(dataUrl, 'JPEG', x, y, drawW, drawH);
  }

  const blob = pdf.output('blob');
  const cleanName = outputName.trim().toLowerCase().endsWith('.pdf')
    ? outputName.trim()
    : `${outputName.trim() || 'Документ'}.pdf`;
  return new File([blob], cleanName, { type: 'application/pdf' });
}

// Line-by-line LCS diff for File Version History & Document Comparison
export function computeLineDiff(oldText = '', newText = '') {
  const a = String(oldText).split('\n');
  const b = String(newText).split('\n');
  const m = a.length;
  const n = b.length;

  // Keep diff fast even for large files
  if (m * n > 250000) {
    const out = [];
    const max = Math.max(m, n);
    for (let i = 0; i < max; i++) {
      if (a[i] === b[i]) out.push({ type: 'same', text: a[i] ?? '' });
      else {
        if (i < m) out.push({ type: 'removed', text: a[i] });
        if (i < n) out.push({ type: 'added', text: b[i] });
      }
    }
    return out;
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const result = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) result.push({ type: 'removed', text: a[i++] });
  while (j < n) result.push({ type: 'added', text: b[j++] });
  return result;
}
