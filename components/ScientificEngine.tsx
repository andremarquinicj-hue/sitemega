'use client';
import { parseBets } from '@/lib/v3/parse-bets';
import { useState, useEffect } from 'react';
import {
  Atom,
  BadgeCheck,
  Calculator,
  Download,
  FlaskConical,
  Save,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import type { Ticket } from '@/lib/rules';

type Prob = {
  quadraPlus: number;
  quinaPlus: number;
  sena: number;
  exactQuadraAtLeastOne: number;
  twoOrMorePrizes: number;
  noPrize: number;
};
type Report = {
  sextets: number;
  bets: number;
  cost: number;
  distinctNumbers: number;
  probability: Prob;
  bounds: {
    upperQuadraPlus: number;
    randomQuadraPlus: number;
    booleQuadraPlus: number;
    booleQuinaPlus: number;
    quadraGapToBoole: number;
  };
  certificates: { quadraPlusOptimal: boolean; quinaPlusOptimal: boolean; reason: string[] };
  prizedBetsDistribution: { k: number; outcomes: number; probability: number }[];
  overlapHistogram: number[];
  maxIntersection: number;
  elapsedMs: number;
  engineVersion: string;
};
type CandidateRow = {
  id: string;
  label: string;
  family: string;
  seed: number;
  dominated: boolean;
  runtimeMs: number;
  quadraPlus: number;
  quinaPlus: number;
  sena: number;
  twoOrMore: number;
  certifiedQuadra: boolean;
  certifiedQuina: boolean;
  maxIntersection: number;
  cost: number;
};
type EnginePayload = {
  engineVersion: string;
  input: { objective: string; count: number; pick: number; seed: number; universeSize: number };
  randomBaseline: {
    seeds: number;
    quadraMean: number;
    quadraSd: number;
    quadraMin: number;
    quadraMax: number;
    quinaMean: number;
  };
  gain: { quadraAbsPoints: number; quadraRelative: number; quinaAbsPoints: number; quinaRelative: number };
  explanation: string[];
  warnings: string[];
  elapsedMs: number;
  selected: {
    id: string;
    label: string;
    bets: number[][];
    report: Report;
    trace: { energyZero: boolean; steps: number; seed: number; version: string } | null;
  };
  candidates: CandidateRow[];
};
type PoolOption = {
  id: string;
  label: string;
  pick: number;
  bets: number;
  sextets: number;
  cost: number;
  remainder: number;
  mode: string;
  perParticipant: number;
  officialQuotaCompliant: boolean;
  issues: string[];
  receipts: { bets: number; value: number; quotaValue: number; valid: boolean }[];
};
type PoolPayload = {
  seed: number;
  virada: { bettingDeadline: string; drawDate: string; note: string };
  plan: { budget: number; options: PoolOption[]; notes: string[] };
  portfolios: Record<string, { bets: number[][]; report: Report; energyZero: boolean; popularBets?: number }>;
};
type SciencePayload = {
  origin: string;
  audit: {
    valid: number;
    firstContest: number | null;
    lastContest: number | null;
    lastDate: string | null;
    missingCount: number;
    missingSample: number[];
    duplicatesRemoved: number;
    invalid: number;
    conflictingDuplicates: number[];
    completeFromContest1: boolean;
  };
  tests: {
    n: number;
    summary: string;
    tests: {
      id: string;
      name: string;
      statistic: number;
      df: number | null;
      pValue: number;
      pHolm: number;
      observed: string;
      expected: string;
      verdict: string;
    }[];
  };
  lab: null | {
    draws: number;
    validation: [number, number];
    test: [number, number];
    selected: string;
    verdict: string;
    protocol: string[];
    validationResults: {
      id: string;
      label: string;
      meanHits: number;
      z: number;
      brierGain: number;
      pHolm: number;
    }[];
    testResult: { label: string; meanHits: number; z: number; p: number; evaluated: number };
  };
  labError: string | null;
};

const pct = (p: number, d = 4) =>
  `${(p * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const oneIn = (p: number) => (p > 0 ? `1 em ${Math.round(1 / p).toLocaleString('pt-BR')}` : '—');
const brl = (x: number) => x.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const two = (n: number) => String(n).padStart(2, '0');
function Balls({ nums }: { nums: number[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {nums.map((n) => (
        <span key={n} className="numberball tiny">
          {two(n)}
        </span>
      ))}
    </div>
  );
}
function csv(bets: number[][], name: string) {
  const body = 'jogo;dezenas\n' + bets.map((b, i) => `${i + 1};${b.map(two).join(' ')}`).join('\n');
  const blob = new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw Error(j.error || 'Falha');
  return j as T;
}

function ReportCard({ r, title }: { r: Report; title: string }) {
  return (
    <div className="glass card">
      <div className="eyebrow mb-1">{title}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-3">
        {[
          ['QUADRA+ (≥1 prêmio)', r.probability.quadraPlus],
          ['QUINA+', r.probability.quinaPlus],
          ['SENA', r.probability.sena],
          ['2+ PRÊMIOS', r.probability.twoOrMorePrizes],
        ].map(([l, p]) => (
          <div key={l as string}>
            <div className="eyebrow">{l}</div>
            <div className="text-lg font-extrabold">{pct(p as number, (p as number) < 1e-3 ? 6 : 4)}</div>
            <div className="muted text-[11px]">{oneIn(p as number)}</div>
          </div>
        ))}
      </div>
      <div className="text-xs muted">
        {r.bets} aposta(s) · {r.sextets} combinações simples · {r.distinctNumbers} dezenas distintas · custo{' '}
        {brl(r.cost)} · maior interseção entre apostas: {r.maxIntersection} · cálculo exato em {r.elapsedMs}{' '}
        ms (motor {r.engineVersion})
      </div>
      <div className="text-xs muted mt-1">
        Quadra+ · Média exata de carteiras simples aleatórias {pct(r.bounds.randomQuadraPlus, 5)} · Limite
        superior {pct(r.bounds.upperQuadraPlus, 5)} · Boole {pct(r.bounds.booleQuadraPlus, 5)}
      </div>
      <div className="flex gap-2 flex-wrap mt-3">
        {r.certificates.quadraPlusOptimal && (
          <span className="chip-ok">
            <BadgeCheck size={13} /> Quadra+ ótima (provado)
          </span>
        )}
        {r.certificates.quinaPlusOptimal && (
          <span className="chip-ok">
            <BadgeCheck size={13} /> Quina+ ótima (provado)
          </span>
        )}
        <span className="chip-ok">
          <ShieldCheck size={13} /> Sena: igual a qualquer carteira de {r.sextets} combinações
        </span>
      </div>
      <div className="overflow-auto max-h-72 mt-3">
        <table className="data-table">
          <thead>
            <tr>
              <th>Combinações simples premiadas</th>
              <th>Probabilidade exata</th>
            </tr>
          </thead>
          <tbody>
            {r.prizedBetsDistribution.map((d) => (
              <tr key={d.k}>
                <td>{d.k}</td>
                <td>{pct(d.probability, d.probability < 1e-3 ? 6 : 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ScientificEngine({
  onSave,
}: {
  onSave?: (entry: { name: string; tickets: Ticket[]; cost: number; label: string }) => void;
}) {
  const [tab, setTab] = useState<'opt' | 'cover' | 'pool' | 'science'>('pool');
  const [mode, setMode] = useState<'count' | 'budget'>('count');
  const [count, setCount] = useState(375);
  const [budget, setBudget] = useState(2250);
  const [pick, setPick] = useState(6);
  const [objective, setObjective] = useState<'quadra' | 'quina' | 'sena'>('quadra');
  const [preference, setPreference] = useState<'diversity' | 'concentration'>('diversity');
  const [concSize, setConcSize] = useState(30);
  const [seed, setSeed] = useState('');
  const [avoidPopular, setAvoidPopular] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [engine, setEngine] = useState<EnginePayload | null>(null);
  const [text, setText] = useState('');
  const [cover, setCover] = useState<{
    report: Report;
    randomSameSize: { quadraPlus: number }[];
    gainVsRandom: { quadraAbsPoints: number; quadraRelative: number } | null;
  } | null>(null);
  const [participants, setParticipants] = useState(15);
  const [perPerson, setPerPerson] = useState(150);
  const [pool, setPool] = useState<PoolPayload | null>(null);
  const [science, setScience] = useState<SciencePayload | null>(null);
  const run = async <T,>(f: () => Promise<T>, set: (v: T) => void) => {
    setBusy(true);
    setError('');
    try {
      set(await f());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    setPool(null);
  }, [participants, perPerson, seed, avoidPopular, objective]);
  const optimize = () =>
    run(
      () =>
        post<EnginePayload>('/api/v3/optimize', {
          ...(mode === 'count' ? { count } : { budget }),
          pick,
          objective,
          preference,
          avoidPopular,
          ...(preference === 'concentration' ? { concentrationSize: concSize } : {}),
          ...(seed.trim() ? { seed: Number(seed) } : {}),
        }),
      setEngine,
    );
  const evaluate = () =>
    run(() => post<NonNullable<typeof cover>>('/api/v3/evaluate', { bets: parseBets(text) }), setCover);
  const planPool = (simple = false) =>
    run(
      () =>
        post<PoolPayload>('/api/v3/pool', {
          participants,
          perPerson,
          objective,
          avoidPopular,
          ...(simple ? { picks: [6] } : {}),
          ...(seed.trim() ? { seed: Number(seed) } : {}),
        }),
      setPool,
    );
  const loadScience = () =>
    run(async () => {
      const r = await fetch('/api/v3/science');
      const j = await r.json();
      if (!r.ok) throw Error(j.error || 'Falha');
      return j as SciencePayload;
    }, setScience);
  const save = (bets: number[][], cost: number, label: string) =>
    onSave?.({ name: `3.3 · ${label}`, tickets: bets.map((numbers) => ({ numbers })), cost, label });
  const tabs: [typeof tab, string, typeof Atom][] = [
    ['opt', 'Otimizador', Sparkles],
    ['cover', 'Simulador de cobertura', Calculator],
    ['pool', 'Bolão / Virada', Users],
    ['science', 'Ciência dos dados', FlaskConical],
  ];
  return (
    <div>
      <div className="flex items-start gap-3 mb-5">
        <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-300">
          <Atom size={22} />
        </div>
        <div>
          <div className="eyebrow mb-1">LOTTOMIND AI 3.3 · SCIENTIFIC OPTIMIZATION ENGINE</div>
          <h2 className="page-title gradient-text">Otimização matemática com probabilidades exatas</h2>
          <p className="muted mt-1 leading-relaxed">
            Organiza seus bilhetes para maximizar a cobertura de quadra/quina com certificados de ótimo quando
            existem. A chance de Sena depende só do número de combinações distintas — nenhum método a aumenta.
          </p>
        </div>
      </div>
      <div className="flex gap-2 flex-wrap mb-5">
        {tabs.map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`btn text-xs flex items-center gap-1.5 ${tab === id ? 'btn-primary' : ''}`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>
      {error && (
        <div className="rounded-xl border border-rose-600/40 bg-rose-500/10 text-rose-200 p-3 mb-5">
          {error}
        </div>
      )}

      {tab === 'opt' && (
        <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-5">
          <div className="glass card space-y-3">
            <div className="flex gap-2">
              {(['count', 'budget'] as const).map((m) => (
                <button
                  key={m}
                  className={`btn text-xs flex-1 ${mode === m ? 'btn-primary' : ''}`}
                  onClick={() => setMode(m)}
                >
                  {m === 'count' ? 'Quantidade' : 'Orçamento'}
                </button>
              ))}
            </div>
            {mode === 'count' ? (
              <div>
                <label className="text-xs muted block mb-1">Quantidade de apostas</label>
                <input
                  className="field"
                  type="number"
                  min={1}
                  max={1000}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
                <div className="flex gap-1 flex-wrap mt-2">
                  {[1, 5, 8, 10, 20, 50, 100, 110, 200, 375].map((n) => (
                    <button key={n} className="btn text-[11px] px-2 py-1" onClick={() => setCount(n)}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs muted block mb-1">Orçamento (R$)</label>
                <input
                  className="field"
                  type="number"
                  min={6}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                />
              </div>
            )}
            <div>
              <label className="text-xs muted block mb-1">Dezenas por aposta</label>
              <select className="field" value={pick} onChange={(e) => setPick(Number(e.target.value))}>
                {[6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} dezenas
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs muted block mb-1">Objetivo principal</label>
              <select
                className="field"
                value={objective}
                onChange={(e) => setObjective(e.target.value as typeof objective)}
              >
                <option value="quadra">Quadra (≥1 prêmio)</option>
                <option value="quina">Quina</option>
                <option value="sena">Sena</option>
              </select>
            </div>
            <div>
              <label className="text-xs muted block mb-1">Preferência</label>
              <select
                className="field"
                value={preference}
                onChange={(e) => setPreference(e.target.value as typeof preference)}
              >
                <option value="diversity">Diversidade (recomendado)</option>
                <option value="concentration">Concentração em menos dezenas</option>
              </select>
            </div>
            {preference === 'concentration' && (
              <div>
                <label className="text-xs muted block mb-1">Quantas dezenas usar</label>
                <input
                  className="field"
                  type="number"
                  min={7}
                  max={59}
                  value={concSize}
                  onChange={(e) => setConcSize(Number(e.target.value))}
                />
              </div>
            )}
            <label className="flex items-start gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={avoidPopular}
                onChange={(e) => setAvoidPopular(e.target.checked)}
              />
              <span>
                <b>Anti-divisão</b> — filtro experimental de padrões. O efeito no rateio é desconhecido.
              </span>
            </label>
            <div>
              <label className="text-xs muted block mb-1">Semente (opcional, para reproduzir)</label>
              <input
                className="field"
                value={seed}
                onChange={(e) => setSeed(e.target.value.replace(/[^\d-]/g, ''))}
                placeholder="aleatória"
              />
            </div>
            <button className="btn btn-primary w-full" disabled={busy} onClick={optimize}>
              {busy ? 'Otimizando e calculando…' : 'Otimizar carteira'}
            </button>
            <p className="muted text-[11px]">
              Até ~15 s para 200 apostas: cada carteira candidata é avaliada sobre os 50.063.860 resultados
              possíveis.
            </p>
          </div>
          <div className="space-y-5">
            {engine ? (
              <>
                <ReportCard
                  r={engine.selected.report}
                  title={`CARTEIRA SELECIONADA · ${engine.selected.label}`}
                />
                <div className="glass card">
                  <div className="eyebrow mb-2">POR QUE ESTA CARTEIRA</div>
                  <ul className="text-sm space-y-1.5 list-disc pl-5">
                    {engine.explanation.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                  {engine.warnings.map((w, i) => (
                    <div key={i} className="note mt-3 text-xs">
                      {w}
                    </div>
                  ))}
                  <div className="text-xs muted mt-3">
                    Ganho vs. média de {engine.randomBaseline.seeds} carteiras aleatórias (
                    {pct(engine.randomBaseline.quadraMean)} ± {pct(engine.randomBaseline.quadraSd)}):{' '}
                    <b>
                      {engine.gain.quadraAbsPoints >= 0 ? '+' : ''}
                      {engine.gain.quadraAbsPoints.toFixed(4)} p.p.
                    </b>{' '}
                    ({(engine.gain.quadraRelative * 100).toFixed(2)}% relativo) em quadra+. Semente{' '}
                    {engine.input.seed} · motor {engine.engineVersion} · {engine.elapsedMs} ms.
                  </div>
                </div>
                <div className="glass card">
                  <div className="eyebrow mb-2">COMPARAÇÃO JUSTA (MESMO CUSTO, CÁLCULO EXATO)</div>
                  <div className="h-56 mb-3">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={engine.candidates.map((c) => ({
                          name: c.id.replace('random-', 'aleat. '),
                          v: +(c.quadraPlus * 100).toFixed(4),
                          fam: c.family,
                        }))}
                      >
                        <CartesianGrid vertical={false} stroke="#2a4a37" />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 10, fill: '#9fb8a8' }}
                          interval={0}
                          angle={-25}
                          height={50}
                        />
                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#9fb8a8' }} />
                        <Tooltip formatter={(v: number) => `${v}%`} />
                        <Bar dataKey="v">
                          {engine.candidates.map((c) => (
                            <Cell
                              key={c.id}
                              fill={
                                c.family === 'v3'
                                  ? '#34d399'
                                  : c.family === 'legacy-2.3'
                                    ? '#e8c25a'
                                    : '#64748b'
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Método</th>
                          <th>Quadra+</th>
                          <th>Quina+</th>
                          <th>Sena</th>
                          <th>Certificado</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {engine.candidates.map((c) => (
                          <tr key={c.id}>
                            <td>{c.label}</td>
                            <td>{pct(c.quadraPlus)}</td>
                            <td>{pct(c.quinaPlus, 5)}</td>
                            <td>{oneIn(c.sena)}</td>
                            <td>
                              {c.certifiedQuadra ? 'quadra+ ' : ''}
                              {c.certifiedQuina ? 'quina+' : ''}
                              {!c.certifiedQuadra && !c.certifiedQuina ? '—' : ''}
                            </td>
                            <td>
                              {c.id === engine.selected.id
                                ? 'selecionada'
                                : c.dominated
                                  ? 'dominada'
                                  : 'não dominada'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="glass card">
                  <div className="flex justify-between items-center flex-wrap gap-2 mb-3">
                    <div className="eyebrow">APOSTAS ({engine.selected.bets.length})</div>
                    <div className="flex gap-2">
                      <button
                        className="btn text-xs flex items-center gap-1"
                        onClick={() => csv(engine.selected.bets, 'lottomind-3-0.csv')}
                      >
                        <Download size={14} />
                        CSV
                      </button>
                      {onSave && (
                        <button
                          className="btn text-xs flex items-center gap-1"
                          onClick={() =>
                            save(engine.selected.bets, engine.selected.report.cost, engine.selected.label)
                          }
                        >
                          <Save size={14} />
                          Salvar em Meus jogos
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto">
                    {engine.selected.bets.map((b, i) => (
                      <div key={i} className="rounded-lg border border-[#386347] p-2">
                        <div className="eyebrow mb-1">JOGO {i + 1}</div>
                        <Balls nums={b} />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="glass card muted">Escolha os parâmetros e clique em “Otimizar carteira”.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'cover' && (
        <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-5">
          <div className="glass card space-y-3">
            <label className="text-xs muted block">Cole o CSV do LottoMind ou uma aposta por linha</label>
            <textarea
              className="field min-h-[220px] font-mono text-xs"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'01 07 13 25 41 58\n02 09 17 33 44 60'}
            />
            <button className="btn btn-primary w-full" disabled={busy} onClick={evaluate}>
              {busy ? 'Calculando…' : 'Calcular probabilidades exatas'}
            </button>
            <p className="muted text-[11px]">
              Apostas de 7+ dezenas são expandidas nas combinações simples oficiais. Duplicatas são
              rejeitadas.
            </p>
          </div>
          <div className="space-y-5">
            {cover ? (
              <>
                <ReportCard r={cover.report} title="SEU CONJUNTO" />
                {cover.gainVsRandom && (
                  <div className="note text-sm">
                    Comparado à média de {cover.randomSameSize.length} carteiras aleatórias com o mesmo número
                    de combinações: {cover.gainVsRandom.quadraAbsPoints >= 0 ? '+' : ''}
                    {cover.gainVsRandom.quadraAbsPoints.toFixed(4)} p.p. em quadra+ (
                    {(cover.gainVsRandom.quadraRelative * 100).toFixed(2)}%).
                  </div>
                )}
              </>
            ) : (
              <div className="glass card muted">
                Cole o conteúdo do CSV ou seus jogos para auditar a cobertura do conjunto inteiro (sem somar
                probabilidades sobrepostas).
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'pool' && (
        <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-5">
          <div className="glass card space-y-3">
            <div>
              <label className="text-xs muted block mb-1">Cotas da família</label>
              <input
                className="field"
                type="number"
                min={1}
                max={100}
                value={participants}
                onChange={(e) => setParticipants(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs muted block mb-1">R$ por cota</label>
              <input
                className="field"
                type="number"
                min={1}
                value={perPerson}
                onChange={(e) => setPerPerson(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs muted block mb-1">Objetivo</label>
              <select
                className="field"
                value={objective}
                onChange={(e) => setObjective(e.target.value as typeof objective)}
              >
                <option value="quadra">Quadra</option>
                <option value="quina">Quina</option>
                <option value="sena">Sena</option>
              </select>
            </div>
            <label className="block text-xs muted">
              Semente opcional para repetir a carteira
              <input
                className="field mt-1"
                placeholder="Aleatória a cada geração"
                value={seed}
                onChange={(e) => setSeed(e.target.value.replace(/[^0-9-]/g, ''))}
              />
            </label>
            <label className="flex gap-2 text-xs">
              <input
                type="checkbox"
                checked={avoidPopular}
                onChange={(e) => setAvoidPopular(e.target.checked)}
              />
              Filtrar padrões nos jogos simples. Efeito no rateio desconhecido.
            </label>
            <button className="btn btn-primary w-full" disabled={busy} onClick={() => planPool(true)}>
              {busy
                ? 'Calculando…'
                : 'Gerar ' + Math.floor((participants * perPerson) / 6) + ' jogos simples'}
            </button>
            <button className="btn btn-secondary w-full" disabled={busy} onClick={() => planPool()}>
              {busy ? 'Simulando…' : 'Comparar formatos do bolão'}
            </button>
          </div>
          <div className="space-y-5">
            <div className="glass card">
              <div className="eyebrow gold-text">MEGA DA VIRADA 2026 · CONCURSO 3100</div>
              <h3 className="font-bold text-xl mt-2">
                {brl(participants * perPerson)} · {Math.floor((participants * perPerson) / 6)} jogos simples
              </h3>
              <p className="text-sm muted mt-2">
                Cada dezena tem 10% de chance de sair. O desenho dos jogos muda a cobertura de quadra e quina.
                Gerar a carteira não registra apostas.
              </p>
              {participants > 8 && (
                <p className="text-sm text-amber-300 mt-2">
                  O Bolão CAIXA de seis dezenas permite até 8 cotas. Para {participants} cotas oficiais por
                  recibo, compare os formatos múltiplos.
                </p>
              )}
            </div>
            {pool ? (
              <>
                {pool.portfolios[6] && (
                  <ReportCard
                    r={pool.portfolios[6].report}
                    title={'CARTEIRA GERADA · SEMENTE ' + pool.seed}
                  />
                )}
                <div className="note text-sm">
                  Orçamento {brl(pool.plan.budget)} · Apostas até{' '}
                  {new Date(pool.virada.bettingDeadline).toLocaleString('pt-BR', {
                    timeZone: 'America/Sao_Paulo',
                  })}{' '}
                  · Sorteio{' '}
                  {new Date(pool.virada.drawDate).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}{' '}
                  (Brasília). {pool.virada.note}
                </div>
                <div className="glass card overflow-x-auto">
                  <p className="muted text-xs mb-2">
                    Deslize a tabela para consultar as regras. Cada formato é uma alternativa para o mesmo
                    orçamento.
                  </p>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Formato</th>
                        <th>Custo</th>
                        <th>Comb.</th>
                        <th>Quadra+</th>
                        <th>Quina+</th>
                        <th>Sena</th>
                        <th>Regras</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pool.plan.options.map((o) => {
                        const r = pool.portfolios[o.pick]?.report;
                        return (
                          <tr key={o.id}>
                            <td>{o.label}</td>
                            <td>{brl(o.cost)}</td>
                            <td>{o.sextets}</td>
                            <td>{r ? pct(r.probability.quadraPlus) : '—'}</td>
                            <td>{r ? pct(r.probability.quinaPlus, 5) : '—'}</td>
                            <td>{r ? oneIn(r.probability.sena) : '—'}</td>
                            <td className="text-[11px]">
                              {o.mode === 'bolao-caixa'
                                ? o.officialQuotaCompliant
                                  ? '✔ válido'
                                  : '✖ '
                                : 'grupo próprio · '}
                              {o.issues[0]}{' '}
                              {o.officialQuotaCompliant && (
                                <>
                                  Jogos por recibo {o.receipts.map((r) => r.bets).join(' + ')}. Sobra{' '}
                                  {brl(o.remainder)}.
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {Object.entries(pool.portfolios).map(([p, v]) => (
                  <div key={p} className="glass card">
                    <div className="flex justify-between flex-wrap gap-2 mb-2">
                      <div className="eyebrow">
                        {v.bets.length} APOSTAS DE {p} DEZENAS ·{' '}
                        {v.energyZero
                          ? p === '6'
                            ? 'ótimo certificado (limite de Boole)'
                            : `ótimo certificado entre carteiras de apostas de ${p} dezenas`
                          : 'heurística verificada exatamente'}
                      </div>
                      <div className="flex gap-2">
                        <button
                          className="btn text-xs"
                          title="Baixar CSV"
                          onClick={() => csv(v.bets, `bolao-${p}dezenas.csv`)}
                        >
                          <Download size={14} /> CSV
                        </button>
                        {onSave && (
                          <button
                            className="btn text-xs"
                            onClick={() => save(v.bets, v.report.cost, `Bolão ${v.bets.length}×${p}`)}
                          >
                            <Save size={14} /> Salvar
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="muted text-xs">
                      {v.popularBets !== undefined
                        ? 'Jogos com padrões após o filtro experimental: ' + v.popularBets + ' · '
                        : ''}
                      P(≥2 prêmios): {pct(v.report.probability.twoOrMorePrizes)} · nenhum prêmio:{' '}
                      {pct(v.report.probability.noPrize)}
                    </div>
                    <details className="mt-3">
                      <summary className="text-sm cursor-pointer text-emerald-300">
                        Conferir os {v.bets.length} jogos
                      </summary>
                      <div className="max-h-80 mt-2 overflow-auto">
                        {v.bets.map((b, i) => (
                          <div
                            key={i}
                            className="flex gap-3 py-1.5 text-sm font-mono border-t border-white/10"
                          >
                            <span className="muted">{String(i + 1).padStart(3, '0')}</span>
                            <span>{b.map(two).join(' ')}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  </div>
                ))}
                {pool.plan.notes.map((n, i) => (
                  <p key={i} className="muted text-xs">
                    {n}
                  </p>
                ))}
              </>
            ) : (
              <div className="glass card muted">
                Exemplo da família: 15 cotas × R$ 150 = R$ 2.250 = 375 apostas simples. O comparador mostra
                cobertura exata e se cada formato cabe nas regras do Bolão Caixa.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'science' && (
        <div className="space-y-5">
          <button className="btn btn-primary" disabled={busy} onClick={loadScience}>
            {busy ? 'Analisando todo o histórico…' : 'Executar auditoria + testes + laboratório'}
          </button>
          {science && (
            <>
              <div className="glass card">
                <div className="eyebrow mb-2">AUDITORIA DO HISTÓRICO ({science.origin})</div>
                <div className="text-sm">
                  {science.audit.valid.toLocaleString('pt-BR')} concursos válidos · #
                  {science.audit.firstContest} a #{science.audit.lastContest} · último resultado em{' '}
                  {science.audit.lastDate}
                </div>
                <div
                  className={`text-sm mt-2 ${science.audit.completeFromContest1 ? 'text-emerald-300' : 'text-amber-300'}`}
                >
                  {science.audit.completeFromContest1
                    ? 'Histórico completo desde o concurso 1.'
                    : `Faltam ${science.audit.missingCount.toLocaleString('pt-BR')} concursos entre o #1 e o último (ex.: ${science.audit.missingSample.slice(0, 10).join(', ')}…). Rode o importador com --from=1.`}
                </div>
                <div className="muted text-xs mt-1">
                  Duplicatas removidas: {science.audit.duplicatesRemoved} · inválidos: {science.audit.invalid}{' '}
                  · divergências entre fontes: {science.audit.conflictingDuplicates.length}
                </div>
              </div>
              <div className="glass card overflow-x-auto">
                <div className="eyebrow mb-2">
                  TESTES DE ALEATORIEDADE · {science.tests.n} CONCURSOS · HOLM
                </div>
                <p className="text-sm mb-3">{science.tests.summary}</p>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Teste</th>
                      <th>Estatística</th>
                      <th>p</th>
                      <th>p (Holm)</th>
                      <th>Observado</th>
                      <th>Esperado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {science.tests.tests.map((t) => (
                      <tr key={t.id}>
                        <td>{t.name}</td>
                        <td>
                          {t.statistic.toFixed(2)}
                          {t.df ? ` (gl ${t.df})` : ''}
                        </td>
                        <td>{t.pValue.toFixed(4)}</td>
                        <td>{t.pHolm.toFixed(4)}</td>
                        <td className="text-[11px]">{t.observed}</td>
                        <td className="text-[11px]">{t.expected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {science.lab ? (
                <div className="glass card overflow-x-auto">
                  <div className="eyebrow mb-2">LABORATÓRIO DE PREVISÃO · WALK-FORWARD</div>
                  <p className="text-sm mb-2">
                    <b>{science.lab.verdict}</b>
                  </p>
                  <ul className="muted text-xs list-disc pl-5 mb-3">
                    {science.lab.protocol.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Modelo (validação)</th>
                        <th>Acertos médios</th>
                        <th>z vs 0,6</th>
                        <th>Brier vs uniforme</th>
                        <th>p Holm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {science.lab.validationResults.map((v) => (
                        <tr key={v.id}>
                          <td>{v.label}</td>
                          <td>{v.meanHits.toFixed(4)}</td>
                          <td>{v.z.toFixed(2)}</td>
                          <td>{v.brierGain.toExponential(2)}</td>
                          <td>{v.pHolm.toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="note text-xs mt-3">
                    Teste fora da amostra (concursos {science.lab.test[0]}–{science.lab.test[1]}) do modelo
                    escolhido na validação — {science.lab.testResult.label}:{' '}
                    {science.lab.testResult.meanHits.toFixed(4)} acertos por jogo (esperado 0,6000), z ={' '}
                    {science.lab.testResult.z.toFixed(2)}, p = {science.lab.testResult.p.toFixed(3)}.
                  </div>
                </div>
              ) : (
                <div className="note">{science.labError}</div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
