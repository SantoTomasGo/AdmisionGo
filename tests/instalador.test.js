import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// El instalador escribe a disco el actualizador (%ACT%) y el lanzador (%VBS%) con "echo".
// Si la redirección va al final, cmd lee "1>>" o "2>>" como redirección y corrompe el archivo
// (pasó: el actualizador abortaba con "No se esperaba 2>& en este momento").
const bat = readFileSync('public/ext/instalar-admision.bat', 'utf8').split(/\r?\n/);

describe('instalador de la extensión', () => {
  it('toda línea que escribe un archivo pone la redirección al principio', () => {
    const malas = bat.filter((l) => /^\s*echo\b/i.test(l) && />>?\s*"%[A-Z]+%"\s*$/.test(l));
    expect(malas).toEqual([]);
  });
  it('ninguna línea echo termina en dígito pegado a una redirección', () => {
    const malas = bat.filter((l) => /^\s*>>?"%[A-Z]+%" echo /.test(l) && /\d>>?\s*$/.test(l));
    expect(malas).toEqual([]);
  });
  it('el lanzador silencioso devuelve el código de salida real', () => {
    const vbs = bat.find((l) => l.includes('"%VBS%" echo'));
    expect(vbs).toMatch(/WScript\.Quit .*Run\(.*, 0, True\)/);
  });
  it('el actualizador generado conserva sus comandos completos', () => {
    const act = bat.filter((l) => /^\s*>>?"%ACT%" echo /.test(l)).map((l) => l.replace(/^\s*>>?"%ACT%" echo /, ''));
    expect(act.some((l) => l.startsWith('if /i "%%~1"=="/silencioso" exit /b 1'))).toBe(true);
    expect(act.some((l) => l.endsWith('^>nul 2^>^&1'))).toBe(true);
  });
});
