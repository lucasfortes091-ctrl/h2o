import type { PascalDialect, PipelineCommit } from '../types/h2lens';

function toPascalStringLiteral(value: string, chunkSize = 72): string {
  const escaped = value.replace(/'/g, "''");
  if (escaped.length <= chunkSize) {
    return `'${escaped}'`;
  }

  const parts: string[] = [];
  let cursor = 0;
  while (cursor < escaped.length) {
    let sliceEnd = Math.min(cursor + chunkSize, escaped.length);
    // Não quebrar um par de aspas simples escapadas ('') no meio
    if (sliceEnd < escaped.length && escaped[sliceEnd - 1] === "'" && escaped[sliceEnd] === "'") {
      sliceEnd += 1;
    }
    parts.push(`    '${escaped.slice(cursor, sliceEnd)}'`);
    cursor = sliceEnd;
  }

  return parts.join(' +\n');
}

export function generatePascalVerifier(commit: PipelineCommit, dialect: PascalDialect): string {
  const parentLit = toPascalStringLiteral(commit.parent_sha256, 68);
  const payloadLit = toPascalStringLiteral(commit.payload_json, 72);
  const expectedLit = toPascalStringLiteral(commit.commit_sha256, 68);

  if (dialect === 'delphi') {
    return `program H2LensAuditVerifier;

{
  H2Lens — Referência de Validação SHA-256 (Delphi 10+ / System.Hash)
  Estágio  : ${commit.label} (${commit.modelTag})
  Unidade  : PEM-PLANTA-NE-04 (proton_exchange_membrane, 240 células, 1500 cm²/célula)
  Regra    : SHA-256(ParentHash + '|' + PayloadHydrogen5) [UTF-8]
  Timestamp: ${commit.ts_local}
}

{$APPTYPE CONSOLE}

uses
  System.SysUtils,
  System.Hash;

function ComputeChainedCommitHash(const ParentHash, PayloadHydrogen5: string): string;
var
  ChainedInput: string;
begin
  ChainedInput := ParentHash + '|' + PayloadHydrogen5;
  Result := LowerCase(THashSHA2.GetHashString(ChainedInput, THashSHA2.TSHA2Version.SHA256));
end;

var
  ParentHash: string;
  PayloadHydrogen5: string;
  ExpectedHash: string;
  ComputedHash: string;
begin
  ParentHash := ${parentLit};

  PayloadHydrogen5 :=
${payloadLit};

  ExpectedHash := ${expectedLit};
  ComputedHash := ComputeChainedCommitHash(ParentHash, PayloadHydrogen5);

  Writeln('H2Lens Audit Verifier — PEM-PLANTA-NE-04');
  Writeln('Estágio   : ${commit.label} [${commit.modelTag}]');
  Writeln('Parent    : ', ParentHash);
  Writeln('Esperado  : ', ExpectedHash);
  Writeln('Calculado : ', ComputedHash);

  if SameText(ComputedHash, ExpectedHash) then
  begin
    Writeln('Resultado : VERIFICADO (MATCH EXATO SHA-256)');
    ExitCode := 0;
  end
  else
  begin
    Writeln('Resultado : DIVERGÊNCIA DETECTADA (CADEIA VIOLADA)');
    ExitCode := 1;
  end;
end.
`;
  }

  return `program H2LensAuditVerifier;

{
  H2Lens — Referência de Validação SHA-256 (Free Pascal / FPC 3.2+)
  Estágio  : ${commit.label} (${commit.modelTag})
  Unidade  : PEM-PLANTA-NE-04 (proton_exchange_membrane, 240 células, 1500 cm²/célula)
  Regra    : SHA-256(ParentHash + '|' + PayloadHydrogen5) [UTF-8]
  Compilar : fpc -Mobjfpc -Sh H2LensAuditVerifier.pas
  Timestamp: ${commit.ts_local}
}

{$mode objfpc}{$H+}{$codepage UTF8}

uses
  SysUtils;

const
  SHA256_K: array[0..63] of LongWord = (
    $428a2f98, $71374491, $b5c0fbcf, $e9b5dba5, $3956c25b, $59f111f1, $923f82a4, $ab1c5ed5,
    $d807aa98, $12835b01, $243185be, $550c7dc3, $72be5d74, $80deb1fe, $9bdc06a7, $c19bf174,
    $e49b69c1, $efbe4786, $0fc19dc6, $240ca1cc, $2de92c6f, $4a7484aa, $5cb0a9dc, $76f988da,
    $983e5152, $a831c66d, $b00327c8, $bf597fc7, $c6e00bf3, $d5a79147, $06ca6351, $14292967,
    $27b70a85, $2e1b2138, $4d2c6dfc, $53380d13, $650a7354, $766a0abb, $81c2c92e, $92722c85,
    $a2bfe8a1, $a81a664b, $c24b8b70, $c76c51a3, $d192e819, $d6990624, $f40e3585, $106aa070,
    $19a4c116, $1e376c08, $2748774c, $34b0bcb5, $391c0cb3, $4ed8aa4a, $5b9cca4f, $682e6ff3,
    $748f82ee, $78a5636f, $84c87814, $8cc70208, $90befffa, $a4506ceb, $bef9a3f7, $c67178f2
  );

function RotR(Value: LongWord; Shift: Byte): LongWord; inline;
begin
  Result := (Value shr Shift) or (Value shl (32 - Shift));
end;

function SHA256HexUTF8(const S: RawByteString): string;
var
  MsgLen, PaddedLen, Offset, I: SizeInt;
  Buf: array of Byte;
  BitLen: QWord;
  W: array[0..63] of LongWord;
  H: array[0..7] of LongWord;
  A, B, C, D, E, F, G, HH, S0, S1, Ch, Maj, Temp1, Temp2: LongWord;
begin
  MsgLen := Length(S);
  PaddedLen := ((MsgLen + 9 + 63) div 64) * 64;
  SetLength(Buf, PaddedLen);
  FillChar(Buf[0], PaddedLen, 0);
  if MsgLen > 0 then
    Move(S[1], Buf[0], MsgLen);
  Buf[MsgLen] := $80;

  BitLen := QWord(MsgLen) * 8;
  for I := 0 to 7 do
    Buf[PaddedLen - 1 - I] := Byte((BitLen shr (I * 8)) and $FF);

  H[0] := $6a09e667; H[1] := $bb67ae85; H[2] := $3c6ef372; H[3] := $a54ff53a;
  H[4] := $510e527f; H[5] := $9b05688c; H[6] := $1f83d9ab; H[7] := $5be0cd19;

  Offset := 0;
  while Offset < PaddedLen do
  begin
    for I := 0 to 15 do
      W[I] := (LongWord(Buf[Offset + I * 4]) shl 24) or
              (LongWord(Buf[Offset + I * 4 + 1]) shl 16) or
              (LongWord(Buf[Offset + I * 4 + 2]) shl 8) or
               LongWord(Buf[Offset + I * 4 + 3]);

    for I := 16 to 63 do
    begin
      S0 := RotR(W[I - 15], 7) xor RotR(W[I - 15], 18) xor (W[I - 15] shr 3);
      S1 := RotR(W[I - 2], 17) xor RotR(W[I - 2], 19) xor (W[I - 2] shr 10);
      W[I] := LongWord(QWord(W[I - 16]) + S0 + W[I - 7] + S1);
    end;

    A := H[0]; B := H[1]; C := H[2]; D := H[3];
    E := H[4]; F := H[5]; G := H[6]; HH := H[7];

    for I := 0 to 63 do
    begin
      S1 := RotR(E, 6) xor RotR(E, 11) xor RotR(E, 25);
      Ch := (E and F) xor ((not E) and G);
      Temp1 := LongWord(QWord(HH) + S1 + Ch + SHA256_K[I] + W[I]);
      S0 := RotR(A, 2) xor RotR(A, 13) xor RotR(A, 22);
      Maj := (A and B) xor (A and C) xor (B and C);
      Temp2 := LongWord(QWord(S0) + Maj);

      HH := G; G := F; F := E;
      E := LongWord(QWord(D) + Temp1);
      D := C; C := B; B := A;
      A := LongWord(QWord(Temp1) + Temp2);
    end;

    H[0] := LongWord(QWord(H[0]) + A);
    H[1] := LongWord(QWord(H[1]) + B);
    H[2] := LongWord(QWord(H[2]) + C);
    H[3] := LongWord(QWord(H[3]) + D);
    H[4] := LongWord(QWord(H[4]) + E);
    H[5] := LongWord(QWord(H[5]) + F);
    H[6] := LongWord(QWord(H[6]) + G);
    H[7] := LongWord(QWord(H[7]) + HH);

    Inc(Offset, 64);
  end;

  Result := '';
  for I := 0 to 7 do
    Result := Result + LowerCase(IntToHex(H[I], 8));
end;

function ComputeChainedCommitHash(const ParentHash, PayloadHydrogen5: UTF8String): string;
begin
  Result := SHA256HexUTF8(ParentHash + '|' + PayloadHydrogen5);
end;

var
  ParentHash: UTF8String;
  PayloadHydrogen5: UTF8String;
  ExpectedHash: string;
  ComputedHash: string;
begin
  ParentHash := ${parentLit};

  PayloadHydrogen5 :=
${payloadLit};

  ExpectedHash := ${expectedLit};
  ComputedHash := ComputeChainedCommitHash(ParentHash, PayloadHydrogen5);

  Writeln('H2Lens Audit Verifier — PEM-PLANTA-NE-04');
  Writeln('Estágio   : ${commit.label} [${commit.modelTag}]');
  Writeln('Parent    : ', ParentHash);
  Writeln('Esperado  : ', ExpectedHash);
  Writeln('Calculado : ', ComputedHash);

  if SameText(ComputedHash, ExpectedHash) then
  begin
    Writeln('Resultado : VERIFICADO (MATCH EXATO SHA-256)');
    Halt(0);
  end
  else
  begin
    Writeln('Resultado : DIVERGÊNCIA DETECTADA (CADEIA VIOLADA)');
    Halt(1);
  end;
end.
`;
}
