import { AP_DISTRICTS } from '../data/apDistricts';
import {
  AP_POLICIES,
  DATA_SOURCE_REGISTRY,
  DISTRICT_CROSSWALK,
  HISTORICAL_LIVESTOCK_13,
} from '../data/apSupplemental';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../utils/analytics';

export type RagSourceType = 'policy' | 'district' | 'livestock' | 'crosswalk' | 'methodology';

export interface RagChunk {
  chunkId: string;
  sourceId: string;
  sourceType: RagSourceType;
  title: string;
  category: string;
  districtId?: string;
  excerpt: string;
  reference: string;
}

export interface RetrievedRagChunk extends RagChunk {
  bm25Score: number;
  semanticScore: number;
  hybridScore: number;
  matchedTerms: string[];
}

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  vizag: ['visakhapatnam', 'port', 'vcic'],
  vijayawada: ['ntr', 'capital', 'amaravati'],
  tirupati: ['cbic', 'electronics', 'sri', 'city'],
  pci: ['per', 'capita', 'income'],
  gddp: ['gross', 'district', 'domestic', 'product', 'economy'],
  shrimp: ['aquaculture', 'marine', 'coastal', 'fisheries'],
  aqua: ['aquaculture', 'marine', 'godavari', 'delta'],
  aquaculture: ['aqua', 'marine', 'fisheries', 'fishing', 'cold', 'chain'],
  solar: ['renewable', 'energy', 'wind', 'rayalaseema', 'nredcap'],
  green: ['renewable', 'hydrogen', 'clean', 'energy'],
  tribal: ['alluri', 'sitharama', 'raju', 'parvathipuram', 'manyam', 'priority'],
  cattle: ['livestock', 'buffalo', 'dairy', 'census'],
  buffalo: ['livestock', 'cattle', 'dairy', 'census'],
  shap: ['shapley', 'explainable', 'attribution', 'random', 'forest'],
  gcn: ['spatial', 'graph', 'spillover', 'gnn', 'adjacency'],
  ets: ['forecast', 'holt', 'walk', 'forward', 'backtest'],
  port: ['maritime', 'logistics', 'apmb', 'krishnapatnam', 'kakinada', 'visakhapatnam'],
  subsidy: ['incentives', 'policy', 'capital', 'sgst', 'msme'],
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'what', 'which', 'how', 'why', 'where', 'when', 'into', 'about', 'across',
  'their', 'there', 'have', 'has', 'had', 'been', 'will', 'would', 'could',
  'should', 'than', 'then', 'only', 'also', 'more', 'most', 'very', 'some',
  'such', 'all', 'any', 'our', 'your', 'its', 'per', 'via',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\-%]+/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function expandQueryTokens(tokens: string[]): string[] {
  const expanded = [...tokens];
  for (const t of tokens) {
    const syns = DOMAIN_SYNONYMS[t];
    if (syns) expanded.push(...syns);
  }
  return Array.from(new Set(expanded));
}

function buildCharNgrams(text: string): Map<string, number> {
  const cleaned = text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const counts = new Map<string, number>();
  // Combine word unigrams (higher weight) and character 3-grams for morphological semantic similarity
  for (const w of tokenize(cleaned)) {
    counts.set(`w:${w}`, (counts.get(`w:${w}`) ?? 0) + 2.2);
  }
  const padded = ` ${cleaned} `;
  for (let i = 0; i <= padded.length - 3; i++) {
    const tri = padded.slice(i, i + 3);
    if (tri.trim().length < 2) continue;
    counts.set(`c:${tri}`, (counts.get(`c:${tri}`) ?? 0) + 0.5);
  }
  return counts;
}

interface IndexedChunk {
  chunk: RagChunk;
  tokens: string[];
  termFreq: Map<string, number>;
  docLen: number;
  denseVec: Map<string, number>;
  denseNorm: number;
}

function buildCorpusChunks(): RagChunk[] {
  const chunks: RagChunk[] = [];
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  // 1. AP Government Policies (split into overview + incentives/eligibility chunks for fine-grained RAG)
  for (const p of AP_POLICIES) {
    chunks.push({
      chunkId: `${p.id}-OV`,
      sourceId: p.id,
      sourceType: 'policy',
      title: `${p.title} — Overview`,
      category: p.category,
      excerpt: `[${p.id}] ${p.title} (${p.validityPeriod}, ${p.authority}). ${p.summary} Target regions: ${p.targetRegions.join(', ')}. Target sectors: ${p.targetSectors.join(', ')}.`,
      reference: p.sourceReference,
    });
    chunks.push({
      chunkId: `${p.id}-INC`,
      sourceId: p.id,
      sourceType: 'policy',
      title: `${p.title} — Incentives & Eligibility`,
      category: p.category,
      excerpt: `[${p.id}] Incentives under ${p.title}: ${p.incentives.join('; ')}. Eligibility: ${p.eligibility}`,
      reference: p.sourceReference,
    });
  }

  // 2. All 26 District Analytical Profiles
  for (const a of analytics) {
    const d = a.district;
    chunks.push({
      chunkId: `DIST-${d.code}`,
      sourceId: 'DS-001',
      sourceType: 'district',
      title: `${d.name} (${d.region}) — 2024–25 Analytical Baseline`,
      category: d.region,
      districtId: d.id,
      excerpt: `${d.name} (${d.code}, HQ: ${d.headquarters}, ${d.mandals} mandals, Predecessor 13-district: ${d.predecessor13}). GDDP Current: ₹${d.gddpCurrentCr} Cr, Constant: ₹${d.gddpConstantCr} Cr, NDDP: ₹${d.nddpCurrentCr} Cr, Per Capita Income: ₹${d.perCapitaIncomeRs}, Real Growth: ${d.realGrowthPct}% (5-yr CAGR ${d.cagr5YrPct}%). Sector GVA: Agriculture ${d.agricultureSharePct}%, Industry ${d.industrySharePct}%, Services ${d.servicesSharePct}% (Diversification ${a.diversificationScore}/100, HHI ${a.hhi}). DEI Score: ${a.deiScore}/100 (Rank #${a.rank}/26, ${a.devClass}). Corridor: ${d.corridorTag}. Port/Rail Access: ${d.portRailAccessScore}/100, Literacy: ${d.literacyPct}%, Urbanisation: ${d.urbanisationPct}%, Composite Risk: ${a.compositeRiskScore}/100 (${a.riskLevel}).`,
      reference: 'DS-001: AP Socio-Economic Analytical Baseline (2024–25)',
    });
  }

  // 3. Historical Livestock Census (13 Original Districts, 2007 vs 2019)
  for (const row of HISTORICAL_LIVESTOCK_13) {
    const cattlePct = (((row.cattle2019 - row.cattle2007) / Math.max(1, row.cattle2007)) * 100).toFixed(1);
    const bufPct = (((row.buffalo2019 - row.buffalo2007) / Math.max(1, row.buffalo2007)) * 100).toFixed(1);
    chunks.push({
      chunkId: `LVS-${row.oldDistrictId.replace('old-', '').toUpperCase()}`,
      sourceId: 'DS-004',
      sourceType: 'livestock',
      title: `${row.oldDistrictName} — Livestock Census (2007 vs 2019)`,
      category: row.region,
      excerpt: `Historical 13-District Livestock Record for ${row.oldDistrictName} (${row.region}, Area ${row.areaSqKm} sq km): Cattle changed from ${row.cattle2007.toLocaleString('en-IN')} (2007) to ${row.cattle2019.toLocaleString('en-IN')} (2019, ${cattlePct}%). Buffalo changed from ${row.buffalo2007.toLocaleString('en-IN')} (2007) to ${row.buffalo2019.toLocaleString('en-IN')} (2019, ${bufPct}%). Successor 26-district units: ${row.successorDistricts.join(', ')}. Original 13-district geography is strictly preserved without artificial splitting.`,
      reference: 'DS-004 & DS-005: Livestock Census Illustrative Baseline (2007 & 2019)',
    });
  }

  // 4. 13-to-26 District Reorganisation Crosswalk Summary Chunks
  for (const cw of DISTRICT_CROSSWALK) {
    chunks.push({
      chunkId: `XWK-${cw.mappingId}`,
      sourceId: 'DS-007',
      sourceType: 'crosswalk',
      title: `Boundary Crosswalk ${cw.mappingId}: ${cw.oldDistrictName}`,
      category: cw.allocationMethod,
      excerpt: `AP April 2022 Reorganisation Crosswalk [${cw.mappingId}]: Original district ${cw.oldDistrictName} (${cw.mandalsTransferred}) mapped into successor districts: ${cw.successorDistricts.join(', ')}. Method: ${cw.allocationMethod}. Effective: ${cw.effectiveDate}. Status: ${cw.verificationStatus}.`,
      reference: 'DS-007: Survey of India & AP Reorganisation Crosswalk',
    });
  }

  // 5. Methodology & Governance Chunks
  chunks.push(
    {
      chunkId: 'METH-DEI-01',
      sourceId: 'DS-001',
      sourceType: 'methodology',
      title: 'District Economic Development Index (DEI) & Tier Classification',
      category: 'Methodology',
      excerpt:
        'DEI combines 6 min-max normalised dimensions: Economic Output (25%), Agriculture & Livestock (20%), Industrial Base (20%), Human Development (15%), Infrastructure (10%), and Market/Port Access (10%). Tier thresholds: Class A >= 72, Class B 60–71.9, Class C 50–59.9, Class D < 50 (Priority Support).',
      reference: 'Chapter 14 & 18 Methodology Specification',
    },
    {
      chunkId: 'METH-ML-02',
      sourceId: 'DS-001',
      sourceType: 'methodology',
      title: 'Phase 4 Trained ML, Permutation SHAP, ETS & Spatial GCN Architecture',
      category: 'Methodology',
      excerpt:
        'Phase 4 models use 10 strictly leak-free socio-economic and infrastructure predictors (excluding DEI, rank, devClass, risk, and growth targets) with fold-isolated StandardScaler. Includes Stratified K-Fold Random Forest and Softmax GBDT classifiers, exact Jacobi covariance PCA + K-Means++ (Silhouette & Davies-Bouldin), 48-permutation Game-Theoretic Shapley values satisfying phi_0 + sum(phi_j) = f(x), Liu-Ting-Zhou Isolation Forest s(x,n), Holt Damped-Trend ETS expanding-window walk-forward backtesting, and a 2-layer symmetric normalized Spatial GCN benchmarked against a non-spatial MLP.',
      reference: 'Chapters 18–25 Trained ML Specification',
    },
    {
      chunkId: 'METH-FIN-03',
      sourceId: 'DS-002',
      sourceType: 'methodology',
      title: 'Investment Project Finance DCF, WACC, DSCR & Monte Carlo',
      category: 'Methodology',
      excerpt:
        'Project finance valuation separates Unlevered Free Cash Flow (FCFF = EBIT*(1-t) + Depreciation, discounted at WACC for NPV and Project IRR) from Debt Service Coverage (CFADS = EBITDA - CashTax, yielding after-tax DSCR). Monte Carlo risk analysis runs deterministic seeded simulations over CAPEX, revenue, OPEX, and discount rate uncertainty.',
      reference: 'Chapters 26–29 Investment Intelligence Specification',
    },
    {
      chunkId: 'METH-GOV-04',
      sourceId: 'DS-007',
      sourceType: 'methodology',
      title: 'Data Governance, Provenance & Boundary Integrity Rules',
      category: 'Governance',
      excerpt: `Registered data sources (${DATA_SOURCE_REGISTRY.map((d) => `${d.id}: ${d.name} [${d.status}]`).join('; ')}). All 2024–25 figures are explicitly labelled as calibrated analytical baselines until verified DES/DAHD/Gazette overrides are published via Firestore Admin RBAC. Historical 13-district livestock observations are never artificially disaggregated across 26 districts.`,
      reference: 'Chapters 9–11 & 48 Responsible AI Governance',
    }
  );

  return chunks;
}

class HybridRagIndex {
  private indexed: IndexedChunk[] = [];
  private df = new Map<string, number>();
  private idfDense = new Map<string, number>();
  private avgDocLen = 1;

  constructor() {
    this.build();
  }

  private build(): void {
    const chunks = buildCorpusChunks();
    const rawItems = chunks.map((chunk) => {
      const fullText = `${chunk.title} ${chunk.category} ${chunk.sourceId} ${chunk.excerpt}`;
      const tokens = tokenize(fullText);
      const termFreq = new Map<string, number>();
      for (const tok of tokens) {
        termFreq.set(tok, (termFreq.get(tok) ?? 0) + 1);
      }
      const ngrams = buildCharNgrams(fullText);
      return { chunk, tokens, termFreq, ngrams };
    });

    const N = rawItems.length;
    let totalLen = 0;
    const ngramDf = new Map<string, number>();

    for (const item of rawItems) {
      totalLen += item.tokens.length;
      for (const tok of item.termFreq.keys()) {
        this.df.set(tok, (this.df.get(tok) ?? 0) + 1);
      }
      for (const ng of item.ngrams.keys()) {
        ngramDf.set(ng, (ngramDf.get(ng) ?? 0) + 1);
      }
    }
    this.avgDocLen = Math.max(1, totalLen / Math.max(1, N));

    for (const [ng, docFreq] of ngramDf.entries()) {
      this.idfDense.set(ng, Math.log((N + 1) / (docFreq + 1)) + 1);
    }

    this.indexed = rawItems.map((item) => {
      const denseVec = new Map<string, number>();
      let normSq = 0;
      for (const [ng, tf] of item.ngrams.entries()) {
        const w = (1 + Math.log(tf)) * (this.idfDense.get(ng) ?? 1);
        denseVec.set(ng, w);
        normSq += w * w;
      }
      return {
        chunk: item.chunk,
        tokens: item.tokens,
        termFreq: item.termFreq,
        docLen: item.tokens.length,
        denseVec,
        denseNorm: Math.sqrt(normSq) || 1,
      };
    });
  }

  getAllChunks(): RagChunk[] {
    return this.indexed.map((i) => i.chunk);
  }

  getChunkById(chunkId: string): RagChunk | undefined {
    return this.indexed.find((i) => i.chunk.chunkId === chunkId)?.chunk;
  }

  search(options: {
    query: string;
    topK?: number;
    sourceType?: RagSourceType;
    selectedDistrictId?: string;
  }): RetrievedRagChunk[] {
    const topK = Math.max(1, Math.min(12, Math.round(options.topK ?? 6)));
    const rawTokens = tokenize(options.query);
    const expandedTokens = expandQueryTokens(rawTokens);

    const candidates = options.sourceType
      ? this.indexed.filter((i) => i.chunk.sourceType === options.sourceType)
      : this.indexed;

    if (candidates.length === 0) return [];

    // Build query dense vector
    const qNgrams = buildCharNgrams(
      `${options.query} ${expandedTokens.join(' ')}`
    );
    const qVec = new Map<string, number>();
    let qNormSq = 0;
    for (const [ng, tf] of qNgrams.entries()) {
      const w = (1 + Math.log(tf)) * (this.idfDense.get(ng) ?? 1);
      qVec.set(ng, w);
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq) || 1;

    const N = this.indexed.length;
    const k1 = 1.5;
    const b = 0.75;

    const scored = candidates.map((item) => {
      // 1. BM25 lexical score
      let bm25 = 0;
      const matched: string[] = [];
      for (const tok of expandedTokens) {
        const f = item.termFreq.get(tok) ?? 0;
        if (f === 0) continue;
        matched.push(tok);
        const docFreq = this.df.get(tok) ?? 0;
        const idf = Math.log((N - docFreq + 0.5) / (docFreq + 0.5) + 1);
        const tfNorm = (f * (k1 + 1)) / (f + k1 * (1 - b + (b * item.docLen) / this.avgDocLen));
        const isExact = rawTokens.includes(tok) ? 1.0 : 0.55;
        bm25 += idf * tfNorm * isExact;
      }

      // 2. Dense semantic cosine similarity
      let dot = 0;
      for (const [ng, qw] of qVec.entries()) {
        const dw = item.denseVec.get(ng);
        if (dw) dot += qw * dw;
      }
      const cosine = dot / (qNorm * item.denseNorm);

      return { item, bm25, cosine, matched: Array.from(new Set(matched)).slice(0, 6) };
    });

    // Reciprocal Rank Fusion (RRF, k=40) combining lexical BM25 + dense semantic rank
    const bm25Order = [...scored].sort((a, b) => b.bm25 - a.bm25);
    const semOrder = [...scored].sort((a, b) => b.cosine - a.cosine);

    const bm25Rank = new Map(bm25Order.map((s, idx) => [s.item.chunk.chunkId, idx + 1]));
    const semRank = new Map(semOrder.map((s, idx) => [s.item.chunk.chunkId, idx + 1]));

    const rrfK = 40;
    const fused = scored.map((s) => {
      const rB = bm25Rank.get(s.item.chunk.chunkId) ?? candidates.length;
      const rS = semRank.get(s.item.chunk.chunkId) ?? candidates.length;
      const districtBoost =
        options.selectedDistrictId && s.item.chunk.districtId === options.selectedDistrictId ? 0.008 : 0;
      const rrf = 0.55 / (rrfK + rB) + 0.45 / (rrfK + rS) + districtBoost;
      // Scale into intuitive 0..100 confidence score
      const normalizedScore = Math.min(99.9, Number(((rrf / (1 / (rrfK + 1) + 0.008)) * 100).toFixed(1)));
      return {
        ...s.item.chunk,
        bm25Score: Number(s.bm25.toFixed(3)),
        semanticScore: Number(s.cosine.toFixed(3)),
        hybridScore: normalizedScore,
        matchedTerms: s.matched,
      };
    });

    fused.sort((a, b) => b.hybridScore - a.hybridScore);
    return fused.slice(0, topK);
  }
}

let cachedIndex: HybridRagIndex | null = null;

export function getHybridRagIndex(): HybridRagIndex {
  if (!cachedIndex) {
    cachedIndex = new HybridRagIndex();
  }
  return cachedIndex;
}

export function hybridSearchRag(options: {
  query: string;
  topK?: number;
  sourceType?: RagSourceType;
  selectedDistrictId?: string;
}): RetrievedRagChunk[] {
  return getHybridRagIndex().search(options);
}
