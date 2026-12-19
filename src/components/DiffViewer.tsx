import { useMemo, useState } from 'react';
import type { DiffLine, DiffMode, PipelineCommit } from '../types/h2lens';
import { buildCommitDiffLines } from '../utils/pipeline';
import { shortHash } from '../utils/sha256';
import { Check, Copy } from 'lucide-react';

interface DiffViewerProps {
  parentCommit: PipelineCommit | null;
  currentCommit: PipelineCommit;
  defaultMode?: DiffMode;
  compact?: boolean;
}

export function DiffViewer({
  parentCommit,
  currentCommit,
  defaultMode = 'unified',
  compact = false,
}: DiffViewerProps) {
  const [mode, setMode] = useState<DiffMode>(defaultMode);
  const [copiedHash, setCopiedHash] = useState(false);

  const lines = useMemo(
    () => buildCommitDiffLines(parentCommit, currentCommit),
    [parentCommit, currentCommit],
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of lines) {
      if (line.type === 'add' || line.type === 'hash') added++;
      if (line.type === 'remove') removed++;
    }
    return { added, removed };
  }, [lines]);

  // Para modo lado a lado, agrupamos em pares de linhas mantendo alinhamento contextual
  const splitRows = useMemo(() => {
    const rows: Array<{ left: DiffLine | null; right: DiffLine | null }> = [];
    let idx = 0;
    while (idx < lines.length) {
      const curr = lines[idx];
      if (curr.type === 'context') {
        rows.push({ left: curr, right: curr });
        idx++;
      } else {
        const removes: DiffLine[] = [];
        const adds: DiffLine[] = [];
        while (idx < lines.length && lines[idx].type === 'remove') {
          removes.push(lines[idx++]);
        }
        while (idx < lines.length && (lines[idx].type === 'add' || lines[idx].type === 'hash')) {
          adds.push(lines[idx++]);
        }
        const pairCount = Math.max(removes.length, adds.length);
        for (let p = 0; p < pairCount; p++) {
          rows.push({
            left: removes[p] ?? null,
            right: adds[p] ?? null,
          });
        }
      }
    }
    return rows;
  }, [lines]);

  const handleCopyHash = async () => {
    try {
      await navigator.clipboard.writeText(currentCommit.commit_sha256);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // Clipboard indisponível em contextos restritos
    }
  };

  return (
    <section
      aria-label="Diff de auditoria entre estágios"
      className="flex flex-col overflow-hidden rounded-md border border-[#1F2937] bg-[#0E131B]"
    >
      {/* Cabeçalho do Diff */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] bg-[#111824] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-medium text-[#F1F5F9]">
            {parentCommit ? parentCommit.label : 'GENESIS'} → {currentCommit.label}
          </span>
          <span aria-hidden="true" className="text-[#475569]">
            ·
          </span>
          <span className="font-mono text-emerald-400 tabular-nums">+{stats.added}</span>
          <span className="font-mono text-rose-400 tabular-nums">−{stats.removed}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyHash}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 font-mono text-[11px] text-cyan-200 transition-colors hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            title="Copiar commit_sha256"
          >
            {copiedHash ? (
              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedHash ? 'Copiado' : `SHA ${shortHash(currentCommit.commit_sha256, 8)}`}</span>
          </button>

          <div
            role="group"
            aria-label="Modo de visualização do Diff"
            className="flex items-center rounded border border-[#1F2937] bg-[#080B10] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode('unified')}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                mode === 'unified'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              Unificado
            </button>
            <button
              type="button"
              onClick={() => setMode('split')}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                mode === 'split'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              Lado a lado
            </button>
          </div>
        </div>
      </div>

      {/* Destaque explícito do novo commit_sha256 no topo do Diff */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 bg-[#0A2029] px-4 py-2 font-mono text-[11px]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-cyan-300">Novo commit_sha256</span>
          <span className="break-all text-cyan-100 tabular-nums">
            {currentCommit.commit_sha256}
          </span>
        </div>
        <span className="shrink-0 text-cyan-300/80">
          pai: {shortHash(currentCommit.parent_sha256, 12)}
        </span>
      </div>

      {/* Corpo do Diff */}
      <div
        className={`overflow-auto font-mono text-[12px] leading-6 ${
          compact ? 'max-h-[460px]' : 'max-h-[680px]'
        }`}
      >
        {mode === 'unified' ? (
          <table className="w-full border-collapse text-left">
            <tbody>
              {lines.map((line, idx) => {
                const rowClass =
                  line.type === 'hash'
                    ? 'bg-[#0C2933] text-cyan-100 font-medium'
                    : line.type === 'add'
                    ? 'bg-[#12261F] text-emerald-200'
                    : line.type === 'remove'
                    ? 'bg-[#2B171B] text-rose-200'
                    : 'text-[#CBD5E1]';

                const gutterChar =
                  line.type === 'hash'
                    ? '*'
                    : line.type === 'add'
                    ? '+'
                    : line.type === 'remove'
                    ? '−'
                    : ' ';

                return (
                  <tr key={`${idx}-${line.oldLineNumber ?? 'n'}-${line.newLineNumber ?? 'n'}`} className={rowClass}>
                    <td className="w-10 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                      {line.oldLineNumber ?? ''}
                    </td>
                    <td className="w-10 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                      {line.newLineNumber ?? ''}
                    </td>
                    <td
                      className={`w-6 select-none text-center text-[11px] font-semibold ${
                        line.type === 'hash'
                          ? 'text-cyan-300'
                          : line.type === 'add'
                          ? 'text-emerald-400'
                          : line.type === 'remove'
                          ? 'text-rose-400'
                          : 'text-[#475569]'
                      }`}
                    >
                      {gutterChar}
                    </td>
                    <td className="whitespace-pre pr-4">{line.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#1F2937] bg-[#0B0F16] text-[11px] font-medium text-[#8B98AB]">
                <th className="w-1/2 border-r border-[#1F2937] px-3 py-1.5 font-normal">
                  Anterior · {parentCommit ? parentCommit.label : 'GENESIS'}
                </th>
                <th className="w-1/2 px-3 py-1.5 font-normal">
                  Atual · {currentCommit.label}
                </th>
              </tr>
            </thead>
            <tbody>
              {splitRows.map((row, idx) => (
                <tr key={idx}>
                  <td
                    className={`w-1/2 border-r border-[#1F2937] px-0 align-top ${
                      row.left?.type === 'remove'
                        ? 'bg-[#2B171B] text-rose-200'
                        : 'text-[#94A3B8]'
                    }`}
                  >
                    {row.left ? (
                      <div className="flex">
                        <span className="w-9 shrink-0 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                          {row.left.oldLineNumber}
                        </span>
                        <span className="whitespace-pre px-2">{row.left.text}</span>
                      </div>
                    ) : (
                      <span className="inline-block px-2 text-transparent">·</span>
                    )}
                  </td>
                  <td
                    className={`w-1/2 px-0 align-top ${
                      row.right?.type === 'hash'
                        ? 'bg-[#0C2933] font-medium text-cyan-100'
                        : row.right?.type === 'add'
                        ? 'bg-[#12261F] text-emerald-200'
                        : 'text-[#CBD5E1]'
                    }`}
                  >
                    {row.right ? (
                      <div className="flex">
                        <span className="w-9 shrink-0 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                          {row.right.newLineNumber}
                        </span>
                        <span className="whitespace-pre px-2">{row.right.text}</span>
                      </div>
                    ) : (
                      <span className="inline-block px-2 text-transparent">·</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
