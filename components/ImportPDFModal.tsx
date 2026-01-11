import React, { useState, useRef, useCallback } from 'react';
import { BrutalModal, BrutalButton, cn } from './ui/BrutalComponents';
import { Upload, Loader2, Check, X, AlertTriangle } from 'lucide-react';
import { ExtractedTransaction, TransactionType } from '../types';
import { extractTransactionsFromText } from '../services/aiService';
import { extractTextFromImage, extractTextFromMultipleImages, OCRProgress } from '../services/ocrService';
import { convertPDFToImages, readFileAsArrayBuffer, readFileAsDataURL } from '../services/pdfService';
import { useTransactions } from '../contexts/TransactionsContext';

type ModalStep = 'upload' | 'processing' | 'review' | 'success' | 'error';

const EXPENSE_CATEGORIES = [
  { value: 'Moradia', label: 'Moradia' },
  { value: 'Alimentacao', label: 'Alimentacao' },
  { value: 'Transporte', label: 'Transporte' },
  { value: 'Lazer', label: 'Lazer' },
  { value: 'Saude', label: 'Saude' },
  { value: 'Educacao', label: 'Educacao' },
  { value: 'Outros', label: 'Outros' },
];

const INCOME_CATEGORIES = [
  { value: 'Salario', label: 'Salario' },
  { value: 'Freelance', label: 'Freelance' },
  { value: 'Investimentos', label: 'Investimentos' },
  { value: 'Outros', label: 'Outros' },
];

const TYPE_OPTIONS = [
  { value: TransactionType.EXPENSE, label: 'Despesa' },
  { value: TransactionType.INCOME, label: 'Receita' },
];

interface ImportPDFModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportPDFModal = ({ isOpen, onClose }: ImportPDFModalProps) => {
  const { addTransaction } = useTransactions();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [step, setStep] = useState<ModalStep>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [extractedTransactions, setExtractedTransactions] = useState<ExtractedTransaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState(0);
  const [importing, setImporting] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [processingProgress, setProcessingProgress] = useState<number>(0);
  const [referenceYear, setReferenceYear] = useState<string>('');

  const resetState = () => {
    setStep('upload');
    setIsDragging(false);
    setFileName(null);
    setExtractedTransactions([]);
    setError(null);
    setImportedCount(0);
    setImporting(false);
    setProcessingStatus('');
    setProcessingProgress(0);
    setReferenceYear('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    // Validate file type
    const validTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Formato nao suportado. Use PDF, PNG, JPEG ou WebP.');
      setStep('error');
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      setError('Arquivo muito grande. Maximo 10MB.');
      setStep('error');
      return;
    }

    setFileName(file.name);
    setStep('processing');
    setError(null);
    setProcessingProgress(0);

    try {
      let extractedText = '';

      if (file.type === 'application/pdf') {
        // PDF: Convert to images, then OCR each page
        setProcessingStatus('Convertendo PDF em imagens...');
        const arrayBuffer = await readFileAsArrayBuffer(file);
        const pageImages = await convertPDFToImages(arrayBuffer, 2.0, (progress) => {
          setProcessingStatus(progress.status);
          setProcessingProgress(Math.round(progress.progress * 0.4)); // 0-40%
        });

        setProcessingStatus('Extraindo texto das paginas...');
        const imageDataUrls = pageImages.map(p => p.dataUrl);
        const ocrResult = await extractTextFromMultipleImages(imageDataUrls, (progress) => {
          setProcessingStatus(progress.status);
          setProcessingProgress(40 + Math.round(progress.progress * 0.4)); // 40-80%
        });
        extractedText = ocrResult.text;
      } else {
        // Image: Direct OCR
        setProcessingStatus('Extraindo texto da imagem...');
        const dataUrl = await readFileAsDataURL(file);
        const ocrResult = await extractTextFromImage(dataUrl, (progress) => {
          setProcessingStatus(progress.status);
          setProcessingProgress(Math.round(progress.progress * 0.8)); // 0-80%
        });
        extractedText = ocrResult.text;
      }

      if (!extractedText.trim()) {
        setError('Nao foi possivel extrair texto do documento. Verifique se o arquivo contem texto legivel.');
        setStep('error');
        return;
      }

      // Send extracted text to LLM
      setProcessingStatus('Analisando transacoes com IA...');
      setProcessingProgress(85);
      
      const yearParam = referenceYear ? parseInt(referenceYear, 10) : undefined;
      const transactions = await extractTransactionsFromText(extractedText, yearParam);
      setProcessingProgress(100);
      
      if (transactions.length === 0) {
        setError('Nenhuma transacao encontrada no documento. Verifique se o arquivo contem um extrato ou fatura.');
        setStep('error');
        return;
      }

      setExtractedTransactions(transactions);
      setStep('review');
    } catch (err) {
      console.error('Error processing file:', err);
      setError(err instanceof Error ? err.message : 'Erro ao processar o documento.');
      setStep('error');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  }, []);

  const toggleTransaction = (id: string) => {
    setExtractedTransactions(prev =>
      prev.map(t => t.id === id ? { ...t, selected: !t.selected } : t)
    );
  };

  const toggleAll = () => {
    const allSelected = extractedTransactions.every(t => t.selected);
    setExtractedTransactions(prev =>
      prev.map(t => ({ ...t, selected: !allSelected }))
    );
  };

  const updateTransaction = (id: string, field: keyof ExtractedTransaction, value: any) => {
    setExtractedTransactions(prev =>
      prev.map(t => t.id === id ? { ...t, [field]: value } : t)
    );
  };

  const handleImport = async () => {
    const selectedTransactions = extractedTransactions.filter(t => t.selected);
    if (selectedTransactions.length === 0) {
      setError('Selecione pelo menos uma transacao para importar.');
      return;
    }

    setImporting(true);
    setError(null);

    try {
      for (const t of selectedTransactions) {
        await addTransaction({
          type: t.type,
          description: t.description,
          category: t.category,
          amount: t.amount,
          date: t.date,
        });
      }

      setImportedCount(selectedTransactions.length);
      setStep('success');
    } catch (err) {
      console.error('Error importing transactions:', err);
      setError('Erro ao importar transacoes. Tente novamente.');
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = extractedTransactions.filter(t => t.selected).length;

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title="Importar Extrato">
      {/* UPLOAD STEP */}
      {step === 'upload' && (
        <div className="space-y-6">
          <p className="text-sm text-gray-600">
            Envie um PDF ou imagem de extrato bancario ou fatura de cartao. 
            A IA ira extrair automaticamente as transacoes.
          </p>

          {/* Reference Year Field */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-gray-700">
              Ano de referencia (opcional)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min="2000"
                max="2099"
                placeholder={`Ex: ${new Date().getFullYear()}`}
                value={referenceYear}
                onChange={(e) => setReferenceYear(e.target.value)}
                className="w-32 bg-white border-3 border-brutal-border p-2 font-mono text-sm focus:outline-none"
              />
              <span className="text-xs text-gray-500">
                Se informado, todas as transacoes usarao este ano
              </span>
            </div>
          </div>
          
          {/* Drag and Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "border-3 border-dashed p-12 text-center cursor-pointer transition-all",
              isDragging 
                ? "border-black bg-brutal-muted scale-[1.02]" 
                : "border-brutal-border bg-white hover:border-black hover:bg-brutal-muted"
            )}
          >
            <Upload size={48} className="mx-auto mb-4 opacity-50" />
            <p className="font-bold uppercase text-sm mb-2">
              Arraste um arquivo aqui
            </p>
            <p className="text-xs text-gray-500">
              ou clique para selecionar
            </p>
            <p className="text-xs text-gray-400 mt-4">
              PDF, PNG, JPEG ou WebP (max 10MB)
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>
      )}

      {/* PROCESSING STEP */}
      {step === 'processing' && (
        <div className="py-12 text-center space-y-6">
          <Loader2 size={48} className="mx-auto animate-spin" />
          <div>
            <p className="font-bold uppercase text-lg">Processando documento...</p>
            <p className="text-sm text-gray-500 mt-2">{fileName}</p>
            <p className="text-xs text-gray-400 mt-4">
              {processingStatus || 'Iniciando...'}
            </p>
            {/* Progress bar */}
            <div className="mt-4 mx-auto max-w-xs">
              <div className="h-3 bg-brutal-muted border-2 border-brutal-border">
                <div 
                  className="h-full bg-black transition-all duration-300"
                  style={{ width: `${processingProgress}%` }}
                />
              </div>
              <p className="text-xs font-mono mt-1">{processingProgress}%</p>
            </div>
          </div>
        </div>
      )}

      {/* REVIEW STEP */}
      {step === 'review' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm">
              <span className="font-bold">{extractedTransactions.length}</span> transacoes encontradas
            </p>
            <button
              onClick={toggleAll}
              className="text-xs font-bold uppercase underline hover:no-underline"
            >
              {extractedTransactions.every(t => t.selected) ? 'Desmarcar todas' : 'Selecionar todas'}
            </button>
          </div>

          {/* Transactions List */}
          <div className="max-h-[400px] overflow-y-auto space-y-3 border-3 border-brutal-border p-3 bg-brutal-muted">
            {extractedTransactions.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "bg-white border-2 border-brutal-border p-3 space-y-3 transition-opacity",
                  !t.selected && "opacity-50"
                )}
              >
                {/* Header row with checkbox and confidence */}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div
                      onClick={() => toggleTransaction(t.id)}
                      className={cn(
                        "w-5 h-5 border-2 border-brutal-border flex items-center justify-center cursor-pointer",
                        t.selected ? "bg-black" : "bg-white"
                      )}
                    >
                      {t.selected && <Check size={14} className="text-white" />}
                    </div>
                    <input
                      type="date"
                      value={t.date}
                      onChange={(e) => updateTransaction(t.id, 'date', e.target.value)}
                      className="bg-white border-2 border-brutal-border px-2 py-1 font-mono text-xs focus:outline-none"
                    />
                  </label>
                  {t.confidence !== undefined && (
                    <span className={cn(
                      "text-xs font-mono px-2 py-0.5 border",
                      t.confidence >= 0.8 ? "bg-green-100 border-green-500 text-green-700" :
                      t.confidence >= 0.5 ? "bg-yellow-100 border-yellow-500 text-yellow-700" :
                      "bg-red-100 border-red-500 text-red-700"
                    )}>
                      {Math.round(t.confidence * 100)}%
                    </span>
                  )}
                </div>

                {/* Editable fields */}
                <div className="grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    value={t.description}
                    onChange={(e) => updateTransaction(t.id, 'description', e.target.value)}
                    className="w-full bg-white border-2 border-brutal-border p-2 font-mono text-xs focus:outline-none"
                    placeholder="Descricao"
                  />
                  
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={t.type}
                      onChange={(e) => {
                        const newType = e.target.value as TransactionType;
                        updateTransaction(t.id, 'type', newType);
                        // Reset category when type changes
                        const defaultCat = newType === TransactionType.EXPENSE ? 'Outros' : 'Outros';
                        updateTransaction(t.id, 'category', defaultCat);
                      }}
                      className="bg-white border-2 border-brutal-border p-2 font-mono text-xs focus:outline-none cursor-pointer"
                    >
                      {TYPE_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    
                    <select
                      value={t.category}
                      onChange={(e) => updateTransaction(t.id, 'category', e.target.value)}
                      className="bg-white border-2 border-brutal-border p-2 font-mono text-xs focus:outline-none cursor-pointer"
                    >
                      {(t.type === TransactionType.EXPENSE ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs font-mono text-gray-500">R$</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={t.amount}
                        onChange={(e) => updateTransaction(t.id, 'amount', parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border-2 border-brutal-border p-2 pl-8 font-mono text-xs focus:outline-none text-right"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <div className="bg-black text-white p-3 font-mono text-sm border-l-4 border-white flex items-center gap-2">
              <AlertTriangle size={16} />
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-4 pt-2">
            <BrutalButton
              type="button"
              variant="outline"
              onClick={handleClose}
              className="flex-1"
            >
              Cancelar
            </BrutalButton>
            <BrutalButton
              type="button"
              onClick={handleImport}
              disabled={importing || selectedCount === 0}
              className="flex-1"
            >
              {importing ? 'Importando...' : `Importar ${selectedCount} transacoes`}
            </BrutalButton>
          </div>
        </div>
      )}

      {/* SUCCESS STEP */}
      {step === 'success' && (
        <div className="py-12 text-center space-y-6">
          <div className="w-16 h-16 mx-auto bg-brutal-positive text-white flex items-center justify-center">
            <Check size={32} />
          </div>
          <div>
            <p className="font-bold uppercase text-lg">Importacao concluida!</p>
            <p className="text-sm text-gray-500 mt-2">
              {importedCount} transacoes foram adicionadas com sucesso.
            </p>
          </div>
          <BrutalButton onClick={handleClose}>
            Fechar
          </BrutalButton>
        </div>
      )}

      {/* ERROR STEP */}
      {step === 'error' && (
        <div className="py-12 text-center space-y-6">
          <div className="w-16 h-16 mx-auto bg-black text-white flex items-center justify-center">
            <X size={32} />
          </div>
          <div>
            <p className="font-bold uppercase text-lg">Erro ao processar</p>
            <p className="text-sm text-gray-500 mt-2">
              {error || 'Ocorreu um erro inesperado.'}
            </p>
          </div>
          <div className="flex gap-4 justify-center">
            <BrutalButton variant="outline" onClick={handleClose}>
              Fechar
            </BrutalButton>
            <BrutalButton onClick={resetState}>
              Tentar novamente
            </BrutalButton>
          </div>
        </div>
      )}
    </BrutalModal>
  );
};
