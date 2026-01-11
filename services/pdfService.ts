import * as pdfjsLib from 'pdfjs-dist';

// Configurar o worker do PDF.js
// Usando unpkg.com que espelha o npm diretamente (cdnjs pode estar desatualizado)
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export interface PDFConversionProgress {
  status: string;
  progress: number;
  currentPage?: number;
  totalPages?: number;
}

export interface PDFPageImage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Converte um arquivo PDF em array de imagens (data URLs)
 * @param pdfSource - ArrayBuffer do arquivo PDF
 * @param scale - Escala de renderizacao (1.5 = 150% do tamanho original)
 * @param onProgress - Callback para acompanhar o progresso
 * @returns Array de imagens das paginas do PDF
 */
export const convertPDFToImages = async (
  pdfSource: ArrayBuffer,
  scale: number = 2.0,
  onProgress?: (progress: PDFConversionProgress) => void
): Promise<PDFPageImage[]> => {
  try {
    onProgress?.({
      status: 'Carregando documento PDF...',
      progress: 5
    });

    const pdf = await pdfjsLib.getDocument({ data: pdfSource }).promise;
    const numPages = pdf.numPages;
    const images: PDFPageImage[] = [];

    onProgress?.({
      status: `Documento carregado: ${numPages} pagina(s)`,
      progress: 10,
      totalPages: numPages
    });

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      onProgress?.({
        status: `Renderizando pagina ${pageNum} de ${numPages}...`,
        progress: 10 + Math.round((pageNum / numPages) * 85),
        currentPage: pageNum,
        totalPages: numPages
      });

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      // Criar canvas para renderizar a pagina
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      
      if (!context) {
        throw new Error('Falha ao criar contexto de canvas');
      }

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // Renderizar a pagina no canvas
      // Usar type assertion para compatibilidade com diferentes versoes do pdfjs-dist
      await page.render({
        canvasContext: context,
        viewport: viewport,
        canvas: canvas
      } as Parameters<typeof page.render>[0]).promise;

      // Converter canvas para data URL
      const dataUrl = canvas.toDataURL('image/png');
      
      images.push({
        pageNumber: pageNum,
        dataUrl,
        width: viewport.width,
        height: viewport.height
      });
    }

    onProgress?.({
      status: 'Conversao concluida!',
      progress: 100,
      totalPages: numPages
    });

    return images;
  } catch (error) {
    console.error('PDF Conversion Error:', error);
    throw new Error('Falha ao processar o arquivo PDF. Verifique se o arquivo e valido.');
  }
};

/**
 * Le um File como ArrayBuffer
 * @param file - Arquivo para ler
 * @returns ArrayBuffer do arquivo
 */
export const readFileAsArrayBuffer = (file: File): Promise<ArrayBuffer> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo'));
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Le um File como Data URL (base64)
 * @param file - Arquivo para ler
 * @returns Data URL do arquivo
 */
export const readFileAsDataURL = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo'));
    reader.readAsDataURL(file);
  });
};
