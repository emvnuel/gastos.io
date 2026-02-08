import {
  AIInsight,
  AIInsightType,
  ExtractedTransaction,
  Patrimonio,
  PatrimonioHistory,
  Recorrencia,
  Transaction,
  TransactionType,
} from "../types";
import {
  getActiveRecorrencias,
  getCategoryNamesByType,
  getCurrentMonthOrcamentosWithSpending,
  getCurrentMonthTotals,
  getCurrentMonthTransactions,
  getPatrimonio,
  getPatrimonioHistory,
} from "./databaseService";
import { EXPENSE_CATEGORY_NAMES, INCOME_CATEGORY_NAMES } from "../constants";

const API_BASE_URL = "http://localhost:4141";
const MODEL = "gpt-5-mini";
const VISION_MODEL = "gpt-4o"; // Modelo com suporte a imagens

// Tipos para conteudo multimodal (Vision API)
interface TextContent {
  type: "text";
  text: string;
}

interface ImageUrlContent {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
}

type MessageContent = string | Array<TextContent | ImageUrlContent>;

interface ChatCompletionMessage {
  role: "system" | "user" | "assistant";
  content: MessageContent;
}

interface ChatCompletionResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

type ResponseFormat =
  | { type: "json_object" }
  | {
      type: "json_schema";
      json_schema: {
        name: string;
        strict: boolean;
        schema: Record<string, unknown>;
      };
    };

const createChatCompletion = async (
  messages: ChatCompletionMessage[],
  responseFormat?: ResponseFormat,
  model: string = MODEL
): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      ...(responseFormat && { response_format: responseFormat }),
    }),
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const data: ChatCompletionResponse = await response.json();
  return data.choices[0]?.message?.content || "";
};

interface AnalyzeSpendingOptions {
  maxWords?: number;
  patrimonioHistoryLimit?: number;
  maxTransactionsSent?: number;
}

interface AnalyzeSpendingResponse {
  insights: AIInsight[];
}

const INSIGHTS_RESPONSE_SCHEMA: ResponseFormat = {
  type: "json_schema",
  json_schema: {
    name: "spending_insights",
    strict: true,
    schema: {
      type: "object",
      properties: {
        insights: {
          type: "array",
          description: "Exactly 3 financial insights",
          items: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description: "Short title for the insight"
              },
              message: {
                type: "string",
                description: "Detailed insight message"
              },
              type: {
                type: "string",
                enum: ["cashflow", "anomaly", "education"],
                description: "Type of insight"
              }
            },
            required: ["title", "message", "type"],
            additionalProperties: false
          }
        }
      },
      required: ["insights"],
      additionalProperties: false
    }
  }
};

const normalizeInsightType = (type?: string): AIInsightType => {
  switch ((type || '').toLowerCase()) {
    case 'cashflow':
      return 'cashflow';
    case 'anomaly':
      return 'anomaly';
    case 'education':
      return 'education';
    default:
      return 'general';
  }
};

const parseInsightsResponse = (result: string): AIInsight[] => {
  try {
    const parsed = JSON.parse(result || '{}') as AnalyzeSpendingResponse;
    if (!parsed.insights || !Array.isArray(parsed.insights)) {
      return [];
    }
    return parsed.insights
      .filter((insight) => insight && insight.message)
      .map((insight) => ({
        title: insight.title || 'Insight',
        message: insight.message,
        type: normalizeInsightType(insight.type)
      }));
  } catch (error) {
    console.error('AI Insight Parse Error:', error);
    return [];
  }
};

/**
 * Analisa gastos do mes atual usando IA
 * Busca transacoes e contexto diretamente do banco via SQL
 */
export const analyzeSpending = async (options?: AnalyzeSpendingOptions): Promise<AIInsight[]> => {
  const patrimonioHistoryLimit = options?.patrimonioHistoryLimit ?? 12;
  const maxTransactionsSent = options?.maxTransactionsSent ?? 200;

  const [
    currentMonthTransactions,
    currentMonthTotals,
    patrimonio,
    patrimonioHistory,
    activeRecorrencias,
    currentMonthBudgets,
  ] = await Promise.all([
    getCurrentMonthTransactions(),
    getCurrentMonthTotals(),
    getPatrimonio(),
    getPatrimonioHistory(patrimonioHistoryLimit),
    getActiveRecorrencias(),
    getCurrentMonthOrcamentosWithSpending(),
  ]);

  if (currentMonthTransactions.length === 0) {
    return [
      {
        title: "Sem dados suficientes",
        message: "Nenhuma transacao encontrada no mes atual para analisar.",
        type: "general",
      },
    ];
  }

  const sanitizedTransactions: Transaction[] = currentMonthTransactions
    .slice(0, maxTransactionsSent)
    .map((t) => ({
      id: t.id,
      date: t.date,
      description: t.description,
      category: t.category,
      amount: t.amount,
      type: t.type,
    }));

  const patrimonioSnapshot: {
    current: Patrimonio | null;
    history: PatrimonioHistory[];
    summary: { first?: number; last?: number; delta?: number; deltaPercent?: number };
  } = {
    current: patrimonio,
    history: patrimonioHistory,
    summary: {},
  };

  if (patrimonioHistory.length >= 2) {
    const ordered = [...patrimonioHistory].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const first = ordered[0].value;
    const last = ordered[ordered.length - 1].value;
    const delta = last - first;
    patrimonioSnapshot.summary = {
      first,
      last,
      delta,
      deltaPercent: first !== 0 ? (delta / first) * 100 : undefined,
    };
  } else if (patrimonio && typeof patrimonio.value === "number") {
    patrimonioSnapshot.summary = { last: patrimonio.value };
  }

  const now = new Date();
  const monthWindow = {
    month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
    startDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
    endDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-31`,
  };

  const analysisInput: {
    monthWindow: typeof monthWindow;
    transactions: Transaction[];
    context: {
      totaisDoMes: typeof currentMonthTotals;
      patrimonio: typeof patrimonioSnapshot;
      recorrenciasAtivas: Recorrencia[];
      orcamentosDoMes: typeof currentMonthBudgets;
    };
    meta: {
      maxTransactionsSent: number;
      totalTransactionsInMonth: number;
    };
  } = {
    monthWindow,
    transactions: sanitizedTransactions,
    context: {
      totaisDoMes: currentMonthTotals,
      patrimonio: patrimonioSnapshot,
      recorrenciasAtivas: activeRecorrencias,
      orcamentosDoMes: currentMonthBudgets,
    },
    meta: {
      maxTransactionsSent,
      totalTransactionsInMonth: currentMonthTransactions.length,
    },
  };

  const wordLimitInstruction = options?.maxWords
    ? ` Mantenha cada insight com no maximo ${options.maxWords} palavras.`
    : "";

  try {
    const result = await createChatCompletion(
      [
        {
          role: "system",
          content: `Voce e um amigo sincero que manja de financas e nao tem papas na lingua. Seu trabalho e olhar os gastos e falar a real - com bom humor e um toque de sarcasmo quando merecido.

ESTILO:
- Seja direto e informal, como um amigo no bar
- Use sarcasmo leve quando tiver besteira financeira obvia
- Nada de linguagem corporativa ou de coach
- Pode zoar, mas sempre com dica util junto
- Se tiver tudo certo, reconheca sem frescura

${wordLimitInstruction}Responda em Portugues do Brasil.`,
        },
        {
          role: "user",
          content: `Analisa esses gastos e me da 3 insights:

1. CASHFLOW: Como ta a situacao? No verde, vermelho, ou sobrevivendo? Se continuar assim, o que acontece?

2. ANOMALY: Tem algo estranho? Gastou demais em algo, estourou orcamento, ou tem transacao que destoa? Se tiver tudo normal, qual o maior risco?

3. EDUCATION: Uma dica pratica e especifica. Nada de "economize mais". Algo concreto tipo "para de pedir delivery toda semana" ou "esse streaming ta caro demais pro que voce usa".

Dados:\n${JSON.stringify(analysisInput)}`,
        },
      ],
      INSIGHTS_RESPONSE_SCHEMA
    );

    const insights = parseInsightsResponse(result);
    if (insights.length > 0) {
      return insights;
    }

    return [
      {
        title: "Sem insights disponiveis",
        message: "Nao foi possivel gerar insights no momento.",
        type: "general",
      },
    ];
  } catch (error) {
    console.error("AI API Error:", error);
    return [
      {
        title: "Falha ao analisar",
        message: "Nao foi possivel gerar insights no momento.",
        type: "general",
      },
    ];
  }
};

export const suggestBudget = async (income: number, expenses: number): Promise<any> => {
  try {
    const result = await createChatCompletion(
      [
        {
          role: "system",
          content: "Voce e um assistente financeiro. Responda APENAS com JSON valido, sem texto adicional."
        },
        {
          role: "user",
          content: `Dado uma renda mensal de ${income} e despesas de ${expenses}, sugira 3 cortes orcamentarios rigidos. Responda em JSON com o formato: {"suggestions": [{"area": string, "action": string, "savedAmount": number}]}`
        }
      ],
      { type: "json_object" }
    );

    return JSON.parse(result || '{}');
  } catch (e) {
    console.error(e);
    return null;
  }
};

/**
 * Gera o prompt do sistema para extracao de transacoes
 * Uses dynamic categories from database with fallback to constants
 */
const getExtractionSystemPrompt = async (referenceYear?: number): Promise<string> => {
  // Load dynamic categories from database, fallback to constants
  let expenseCategoryNames: string[];
  let incomeCategoryNames: string[];
  
  try {
    const [dbExpenseNames, dbIncomeNames] = await Promise.all([
      getCategoryNamesByType(TransactionType.EXPENSE),
      getCategoryNamesByType(TransactionType.INCOME),
    ]);
    expenseCategoryNames = dbExpenseNames.length > 0 ? dbExpenseNames : EXPENSE_CATEGORY_NAMES;
    incomeCategoryNames = dbIncomeNames.length > 0 ? dbIncomeNames : INCOME_CATEGORY_NAMES;
  } catch (error) {
    console.warn('Failed to load dynamic categories for AI, using defaults:', error);
    expenseCategoryNames = EXPENSE_CATEGORY_NAMES;
    incomeCategoryNames = INCOME_CATEGORY_NAMES;
  }

  const yearInstruction = referenceYear 
    ? `Use o ano ${referenceYear} para TODAS as transacoes, ignorando qualquer ano diferente que apareça no documento.`
    : `IMPORTANTE sobre o ANO:
  - Primeiro, procure o ano no CABECALHO do documento (ex: "Extrato de 2023", "Fatura 12/2024", "Periodo: 01/2023 a 02/2023")
  - Se encontrar um periodo com anos diferentes (ex: DEZ/2024 a JAN/2025), use o ano correto para cada mes
  - Se a transacao mostrar apenas dia/mes (ex: "15/03"), use o ano encontrado no cabecalho
  - Se nao encontrar ano algum no documento, use o ano atual (${new Date().getFullYear()})
  - NUNCA assuma que todas as transacoes sao do ano atual se o documento indicar outro ano`;

  return `Voce e um especialista em extrair transacoes financeiras de extratos bancarios e faturas de cartao.
Analise o conteudo fornecido (texto ou imagem de extrato bancario, fatura de cartao, recibo, etc) e extraia as transacoes REAIS.

Para cada transacao, identifique:
- date: Data no formato YYYY-MM-DD
- description: Descricao da transacao (limpa e padronizada)
- amount: Valor absoluto (sempre positivo)
- type: "INCOME" para entradas/creditos ou "EXPENSE" para saidas/debitos/compras
- category: Categorize baseado na descricao. Use APENAS estas categorias:
  - Para EXPENSE: ${expenseCategoryNames.join(', ')}
  - Para INCOME: ${incomeCategoryNames.join(', ')}
- confidence: Sua confianca na extracao (0.0 a 1.0)

${yearInstruction}

=== REGRAS PARA EVITAR FALSOS POSITIVOS ===
NAO inclua como transacoes:
- Saldos (saldo anterior, saldo atual, saldo disponivel, saldo bloqueado)
- Limites (limite de credito, limite disponivel, limite total)
- Totais e subtotais (total de despesas, total de receitas, valor total da fatura)
- Cabecalhos e rodapes do extrato
- Informacoes da conta (numero da conta, agencia, nome do titular)
- Taxas informativas que nao sao cobradas (ex: "Taxa de administracao: isento")
- Linhas repetidas que sao apenas formatacao do documento
- Pagamento minimo ou valor minimo da fatura (isso e informativo, nao transacao)
- Encargos rotativos APENAS se forem informativos (se forem cobrados, inclua)

=== REGRAS PARA EVITAR DUPLICADOS ===
- Se a mesma transacao aparecer mais de uma vez (mesmo valor, mesma data, mesma descricao), inclua apenas UMA vez
- Parcelas devem ser tratadas individualmente (ex: "LOJA X 1/3" e "LOJA X 2/3" sao transacoes DIFERENTES)
- Se houver uma linha de "total" seguida de linhas detalhadas, use APENAS as linhas detalhadas
- Pagamento de fatura: se aparecer "PAGAMENTO FATURA" e tambem os itens da fatura, inclua APENAS os itens individuais OU o pagamento, nao ambos
- IOF e juros que aparecem como linha separada sao transacoes validas (inclua)

=== REGRAS PARA TIPOS ===
- EXPENSE: compras, pagamentos, saques, transferencias enviadas, debitos, taxas cobradas, IOF, juros
- INCOME: depositos, transferencias recebidas, creditos, estornos, cashback, rendimentos

=== QUALIDADE DA EXTRACAO ===
- Limpe a descricao removendo caracteres estranhos
- Use confidence baixa (< 0.7) se houver incerteza sobre valor ou tipo
- Se nao conseguir determinar se e receita ou despesa, use EXPENSE como padrao
- Valores zerados ou negativos devem ser ignorados

Responda APENAS com JSON valido, sem texto adicional.

Formato de resposta:
{
  "transactions": [
    {
      "date": "2024-01-15",
      "description": "SUPERMERCADO XYZ",
      "amount": 150.50,
      "type": "EXPENSE",
      "category": "Alimentacao",
      "confidence": 0.95
    }
  ]
}`;
};

/**
 * Processa o resultado da IA e retorna transacoes validadas
 */
const parseAndValidateTransactions = (result: string): ExtractedTransaction[] => {
  const parsed = JSON.parse(result || '{"transactions": []}');
  
  // Map raw transactions
  const rawTransactions: ExtractedTransaction[] = (parsed.transactions || []).map(
    (t: any, index: number) => ({
      id: `extracted-${Date.now()}-${index}`,
      selected: true,
      date: t.date || new Date().toISOString().split('T')[0],
      description: (t.description || 'Transacao sem descricao').trim(),
      category: t.category || 'Outros',
      amount: Math.abs(Number(t.amount) || 0),
      type: t.type === 'INCOME' ? TransactionType.INCOME : TransactionType.EXPENSE,
      confidence: t.confidence || 0.5
    })
  );

  // Filter out invalid transactions (zero/negative amounts, empty descriptions)
  const validTransactions = rawTransactions.filter(t => 
    t.amount > 0 && 
    t.description.length > 0 &&
    t.description.toLowerCase() !== 'transacao sem descricao'
  );

  // Remove duplicates (same date + similar description + same amount)
  const seen = new Set<string>();
  const deduplicatedTransactions = validTransactions.filter(t => {
    // Normalize description for comparison (remove spaces, lowercase)
    const normalizedDesc = t.description.toLowerCase().replace(/\s+/g, '');
    const key = `${t.date}-${normalizedDesc}-${t.amount.toFixed(2)}`;
    
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  // Reassign IDs after deduplication
  return deduplicatedTransactions.map((t, index) => ({
    ...t,
    id: `extracted-${Date.now()}-${index}`
  }));
};

/**
 * Extrai transacoes de texto raw (extraido via OCR ou copiado)
 * @param rawText - Texto extraido do documento
 * @param referenceYear - Ano de referencia para transacoes (opcional, extraido do documento se nao informado)
 * @returns Array de transacoes extraidas
 */
export const extractTransactionsFromText = async (
  rawText: string,
  referenceYear?: number
): Promise<ExtractedTransaction[]> => {
  const systemPrompt = await getExtractionSystemPrompt(referenceYear);

  try {
    const result = await createChatCompletion(
      [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: `Extraia todas as transacoes do seguinte texto de extrato bancario:\n\n${rawText}`
        }
      ],
      { type: "json_object" }
    );

    return parseAndValidateTransactions(result);
  } catch (error) {
    console.error("Text Extraction Error:", error);
    throw new Error("Nao foi possivel extrair transacoes do texto. Verifique se o conteudo e valido.");
  }
};

/**
 * Extrai transacoes de uma imagem usando Vision AI
 * @param imageBase64 - Imagem em formato base64 (data:image/...;base64,...)
 * @param referenceYear - Ano de referencia para transacoes (opcional)
 * @returns Array de transacoes extraidas
 */
export const extractTransactionsFromImage = async (
  imageBase64: string,
  referenceYear?: number
): Promise<ExtractedTransaction[]> => {
  const systemPrompt = await getExtractionSystemPrompt(referenceYear);

  try {
    const result = await createChatCompletion(
      [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: imageBase64,
                detail: "high" // Alta qualidade para melhor leitura de extratos
              }
            },
            {
              type: "text",
              text: "Extraia todas as transacoes desta imagem de extrato bancario ou fatura de cartao."
            }
          ]
        }
      ],
      { type: "json_object" },
      VISION_MODEL
    );

    return parseAndValidateTransactions(result);
  } catch (error) {
    console.error("Vision Extraction Error:", error);
    throw new Error("Nao foi possivel extrair transacoes da imagem via Vision AI.");
  }
};

/**
 * Extrai transacoes de multiplas imagens (ex: PDF com varias paginas)
 * @param images - Array de imagens em formato base64
 * @param referenceYear - Ano de referencia para transacoes (opcional)
 * @param onProgress - Callback para acompanhar o progresso
 * @returns Array de transacoes extraidas (combinadas e deduplicadas)
 */
export const extractTransactionsFromMultipleImages = async (
  images: string[],
  referenceYear?: number,
  onProgress?: (progress: { current: number; total: number; status: string }) => void
): Promise<ExtractedTransaction[]> => {
  const allTransactions: ExtractedTransaction[] = [];

  for (let i = 0; i < images.length; i++) {
    onProgress?.({
      current: i + 1,
      total: images.length,
      status: `Analisando pagina ${i + 1} de ${images.length} com Vision AI...`
    });

    try {
      const pageTransactions = await extractTransactionsFromImage(images[i], referenceYear);
      allTransactions.push(...pageTransactions);
    } catch (error) {
      console.warn(`Falha ao processar pagina ${i + 1}:`, error);
      // Continua processando outras paginas mesmo se uma falhar
    }
  }

  // Deduplica transacoes entre paginas
  const seen = new Set<string>();
  const deduplicatedTransactions = allTransactions.filter(t => {
    const normalizedDesc = t.description.toLowerCase().replace(/\s+/g, '');
    const key = `${t.date}-${normalizedDesc}-${t.amount.toFixed(2)}`;
    
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  // Reassign IDs
  return deduplicatedTransactions.map((t, index) => ({
    ...t,
    id: `extracted-${Date.now()}-${index}`
  }));
};
