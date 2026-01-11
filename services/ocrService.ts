import Tesseract from 'tesseract.js';

export interface OCRProgress {
  status: string;
  progress: number;
}

export interface OCRResult {
  text: string;
  confidence: number;
}

/**
 * Extrai texto de uma imagem usando Tesseract.js OCR
 * @param imageSource - URL da imagem, Blob, File, ou base64 data URL
 * @param onProgress - Callback para acompanhar o progresso
 * @returns Texto extraido e nivel de confianca
 */
export const extractTextFromImage = async (
  imageSource: string | Blob | File,
  onProgress?: (progress: OCRProgress) => void
): Promise<OCRResult> => {
  try {
    const result = await Tesseract.recognize(imageSource, 'por', {
      logger: (m) => {
        if (onProgress && m.status && typeof m.progress === 'number') {
          onProgress({
            status: translateStatus(m.status),
            progress: Math.round(m.progress * 100)
          });
        }
      }
    });

    return {
      text: result.data.text,
      confidence: result.data.confidence
    };
  } catch (error) {
    console.error('OCR Error:', error);
    throw new Error('Falha ao extrair texto da imagem. Verifique se a imagem e valida.');
  }
};

/**
 * Extrai texto de multiplas imagens em sequencia
 * @param images - Array de imagens (URLs, Blobs, ou Files)
 * @param onProgress - Callback para progresso geral
 * @returns Texto combinado de todas as imagens
 */
export const extractTextFromMultipleImages = async (
  images: Array<string | Blob | File>,
  onProgress?: (progress: OCRProgress) => void
): Promise<OCRResult> => {
  const results: OCRResult[] = [];
  
  for (let i = 0; i < images.length; i++) {
    const pageProgress = (progress: OCRProgress) => {
      if (onProgress) {
        const overallProgress = Math.round(
          ((i / images.length) + (progress.progress / 100 / images.length)) * 100
        );
        onProgress({
          status: `Pagina ${i + 1}/${images.length}: ${progress.status}`,
          progress: overallProgress
        });
      }
    };
    
    const result = await extractTextFromImage(images[i], pageProgress);
    results.push(result);
  }

  // Combina todos os textos
  const combinedText = results.map(r => r.text).join('\n\n--- PROXIMA PAGINA ---\n\n');
  const avgConfidence = results.reduce((sum, r) => sum + r.confidence, 0) / results.length;

  return {
    text: combinedText,
    confidence: avgConfidence
  };
};

/**
 * Traduz status do Tesseract para portugues
 */
const translateStatus = (status: string): string => {
  const translations: Record<string, string> = {
    'loading tesseract core': 'Carregando motor OCR...',
    'initializing tesseract': 'Inicializando OCR...',
    'loading language traineddata': 'Carregando idioma...',
    'initializing api': 'Preparando API...',
    'recognizing text': 'Reconhecendo texto...',
    'loaded language traineddata': 'Idioma carregado',
  };
  
  return translations[status] || status;
};
