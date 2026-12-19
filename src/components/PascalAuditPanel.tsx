import { useMemo, useState } from 'react';
import type { PascalDialect, PipelineCommit } from '../types/h2lens';
import { generatePascalVerifier } from '../utils/pascalGenerator';
import { Check, Copy, Download } from 'lucide-react';

interface PascalAuditPanelProps {
  commit: PipelineCommit;
}

function highlightPascalLine(line: string) {
  const trimmed = line.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('}') || trimmed.startsWith('H2Lens') || trimmed.startsWith('Estágio') || trimmed.startsWith('Unidade') || trimmed.startsWith('Regra') || trimmed.startsWith('Compilar') || trimmed.startsWith('Timestamp')) {
    return <span className="text-[#64748B]">{line}</span>;
  }
  if (line.includes("ParentHash + '|' + PayloadHydrogen5")) {
    return <span className="font-semibold text-cyan-200">{line}</span>;
  }
  if (/^\s*(program|uses|const|var|begin|end\.?|function|if|then|else|for|to|do|while|inline)\b/.test(line)) {
    return <span className="text-[#93C5FD]">{line}</span>;
  }
  if (line.includes("'")) {
    return <span className="text-emerald-200">{line}</span>;
  }
  return <span className="text-[#CBD5E1]">{line}</span>;
}

export function PascalAuditPanel({ commit }: PascalAuditPanelProps) {
  const [dialect, setDialect] = useState<PascalDialect>('fpc');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => generatePascalVerifier(commit, dialect), [commit, dialect]);
  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard indisponível
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `H2LensAuditVerifier_${commit.id}_${dialect}.pas`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Referência de Auditoria em Object Pascal"
      className="flex flex-col overflow-hidden rounded-md border border-[#1F2937] bg-[#0E131B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] bg-[#111824] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F1F5F9]">
            Validador SHA-256 em Object Pascal
          </h2>
          <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
            Reproduz exatamente{' '}
            <span className="text-cyan-300">ParentHash + &apos;|&apos; + PayloadHydrogen5</span>{' '}
            em UTF-8 para {commit.label}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Dialeto Object Pascal"
            className="flex items-center rounded border border-[#1F2937] bg-[#080B10] p-0.5"
          >
            <button
              type="button"
              onClick={() => setDialect('fpc')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                dialect === 'fpc'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              Free Pascal (FPC)
            </button>
            <button
              type="button"
              onClick={() => setDialect('delphi')}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                dialect === 'delphi'
                  ? 'bg-[#172130] text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              Delphi (System.Hash)
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[#2B384B] bg-[#080B10] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copiado' : 'Copiar código'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-8 items-center gap-1.5 rounded border border-cyan-500/45 bg-cyan-500/15 px-3 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Baixar .pas</span>
          </button>
        </div>
      </div>

      {/* Resumo de compilação */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] bg-[#0B0F16] px-4 py-2 font-mono text-[11px] text-[#94A3B8]">
        <span>
          {dialect === 'fpc'
            ? 'Compilação autônoma (zero dependências externas): fpc -Mobjfpc -Sh H2LensAuditVerifier.pas'
            : 'Delphi 10 Seattle ou superior utilizando System.Hash (THashSHA2.GetHashString)'}
        </span>
        <span className="text-cyan-300 tabular-nums">
          Esperado: {commit.commit_sha256.slice(0, 16)}…
        </span>
      </div>

      <div className="max-h-[640px] overflow-auto font-mono text-[12px] leading-6">
        <table className="w-full border-collapse text-left">
          <tbody>
            {lines.map((line, idx) => (
              <tr
                key={idx}
                className={
                  line.includes("ParentHash + '|' + PayloadHydrogen5")
                    ? 'bg-[#0C2933]'
                    : 'hover:bg-[#141C28]'
                }
              >
                <td className="w-11 select-none border-r border-[#1A2432] px-2 text-right text-[11px] text-[#64748B] tabular-nums">
                  {idx + 1}
                </td>
                <td className="whitespace-pre px-4">{highlightPascalLine(line)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
