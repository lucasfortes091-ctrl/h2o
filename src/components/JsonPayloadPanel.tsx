import { useMemo, useState } from 'react';
import type { PipelineCommit, Stage03FinalRecord } from '../types/h2lens';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';

interface JsonPayloadPanelProps {
  commit: PipelineCommit;
  finalRecord: Stage03FinalRecord;
  onOpenPascal: () => void;
}

function renderJsonLine(line: string) {
  const match = line.match(/^(\s*)"([^"]+)":\s*(.*)$/);
  if (!match) {
    if (/^\s*"[^"]+",?$/.test(line)) {
      return <span className="text-emerald-200">{line}</span>;
    }
    return <span className="text-[#94A3B8]">{line}</span>;
  }

  const [, indent, key, rest] = match;
  const isHashKey = key === 'commit_sha256' || key === 'parent_sha256';
  let valueClass = 'text-[#E2E8F0]';
  if (rest.startsWith('"')) {
    valueClass = isHashKey ? 'text-cyan-200' : 'text-emerald-200';
  } else if (rest.startsWith('true')) {
    valueClass = 'text-emerald-400';
  } else if (rest.startsWith('false')) {
    valueClass = 'text-amber-300';
  } else if (/^-?\d/.test(rest)) {
    valueClass = 'text-sky-300';
  }

  return (
    <>
      <span>{indent}</span>
      <span className={isHashKey ? 'font-semibold text-cyan-300' : 'text-[#93C5FD]'}>
        &quot;{key}&quot;
      </span>
      <span className="text-[#64748B]">: </span>
      <span className={valueClass}>{rest}</span>
    </>
  );
}

export function JsonPayloadPanel({
  commit,
  finalRecord,
  onOpenPascal,
}: JsonPayloadPanelProps) {
  const [viewMode, setViewMode] = useState<'formatted' | 'canonical'>('formatted');
  const [copied, setCopied] = useState(false);

  const isStage03 = commit.id === '03-transition-auditor';

  const displayedContent = useMemo(() => {
    if (viewMode === 'canonical') {
      return commit.payload_json;
    }
    if (isStage03) {
      return JSON.stringify(finalRecord, null, 2);
    }
    try {
      const parsed = JSON.parse(commit.payload_json);
      return JSON.stringify(
        {
          stage: commit.label,
          model: commit.modelTag,
          parent_sha256: commit.parent_sha256,
          commit_sha256: commit.commit_sha256,
          ...parsed,
        },
        null,
        2,
      );
    } catch {
      return commit.payload_json;
    }
  }, [commit, finalRecord, isStage03, viewMode]);

  const lines = useMemo(() => displayedContent.split('\n'), [displayedContent]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard indisponível
    }
  };

  const handleDownload = () => {
    const blob = new Blob([displayedContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `h2lens-${commit.id}-${viewMode}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Payload JSON padronizado"
      className="flex flex-col overflow-hidden rounded-md border border-[#1F2937] bg-[#0E131B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] bg-[#111824] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#F1F5F9]">
            {isStage03 && viewMode === 'formatted'
              ? 'Payload final padronizado'
              : 'Payload assinado'}
          </span>
          <div
            role="group"
            aria-label="Formato do JSON"
            className="flex items-center rounded border border-[#1F2937] bg-[#080B10] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('formatted')}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                viewMode === 'formatted'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => setViewMode('canonical')}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                viewMode === 'canonical'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              Canônico
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPascal}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2B384B] bg-[#080B10] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-cyan-500/50 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Pascal (.pas)</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copiar JSON"
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2B384B] bg-[#080B10] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Baixar JSON"
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2B384B] bg-[#080B10] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Exportar</span>
          </button>
        </div>
      </div>

      <div className="max-h-[460px] overflow-auto p-0 font-mono text-[12px] leading-6">
        {viewMode === 'canonical' ? (
          <div className="p-4 break-all text-[#CBD5E1]">{displayedContent}</div>
        ) : (
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => (
                <tr
                  key={idx}
                  className={
                    line.includes('"commit_sha256"')
                      ? 'bg-[#0C2933]'
                      : 'hover:bg-[#141C28]'
                  }
                >
                  <td className="w-10 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="whitespace-pre px-4">{renderJsonLine(line)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
