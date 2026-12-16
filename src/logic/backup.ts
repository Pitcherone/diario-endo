import { db, TABLES } from '../db';

export const BACKUP_APP = 'diario-endo';
export const BACKUP_VERSION = 1;

export class BackupError extends Error {}

const SECRET = ['geminiKey', 'openrouterKey'];

type Tables = Partial<Record<(typeof TABLES)[number], any[]>>;
interface BackupFile { app: string; version: number; exportedAt?: string; tables: Tables; }

export async function exportAll(): Promise<Blob> {
  const tables: Tables = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  // Las claves de la IA no salen del móvil: la copia se comparte por Drive o WhatsApp.
  tables.settings = (tables.settings ?? []).map(r => ({ ...r, value: Object.fromEntries(Object.entries(r.value ?? {}).filter(([k]) => !SECRET.includes(k))) }));
  const file: BackupFile = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

function parse(text: string): BackupFile {
  let data: any;
  try { data = JSON.parse(text); } catch { throw new BackupError('El archivo no es una copia válida (no se puede leer).'); }
  if (!data || data.app !== BACKUP_APP) throw new BackupError('Este archivo no es una copia de Diario Endo.');
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) throw new BackupError('La copia es de otra versión de la app y no se puede importar.');
  if (!data.tables || typeof data.tables !== 'object') throw new BackupError('La copia está incompleta.');
  for (const [name, rows] of Object.entries(data.tables)) {
    if (!(TABLES as readonly string[]).includes(name)) throw new BackupError(`La copia tiene una tabla desconocida: ${name}.`);
    if (!Array.isArray(rows)) throw new BackupError(`La tabla ${name} de la copia está dañada.`);
  }
  return data;
}

/** Valida todo antes de tocar la base de datos; la escritura va en una transacción. */
export async function importAll(file: Blob, mode: 'replace' | 'merge'): Promise<void> {
  const data = parse(await file.text());
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    const keep = Object.fromEntries(Object.entries((await db.settings.get('main'))?.value ?? {}).filter(([k]) => SECRET.includes(k)));
    for (const t of TABLES) {
      const rows = data.tables[t];
      if (mode === 'replace') {
        await db.table(t).clear();
        if (rows?.length) await db.table(t).bulkPut(rows);
        if (t === 'settings') { const cur = await db.settings.get('main'); if (cur || Object.keys(keep).length) await db.settings.put({ key: 'main', value: { ...(cur?.value ?? {}), ...keep } as any }); }
        continue;
      }
      if (!rows?.length) continue;
      if (t === 'settings') {
        for (const row of rows) {
          const prev = await db.settings.get(row.key);
          await db.settings.put({ key: row.key, value: { ...(prev?.value ?? {}), ...(row.value ?? {}) } });
        }
      } else {
        // Solo añade lo que no existe: no pisa lo que ya se haya apuntado o cambiado.
        const table = db.table(t);
        const pk = table.schema.primKey.keyPath as string;
        for (const row of rows) if (row[pk] == null || !(await table.get(row[pk]))) await table.put(row);
      }
    }
  });
}
