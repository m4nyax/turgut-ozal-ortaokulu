import React, { useMemo, useState } from 'react';
import { ClipboardPaste, FileSpreadsheet, Upload } from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { ExamClass, ExamCourse, ExamPanelState, ExamRoom } from '@/types';

export type ExamImportEntity = 'classes' | 'rooms' | 'courses';

interface ColSpec {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

const SPECS: Record<
  ExamImportEntity,
  { title: string; columns: ColSpec[]; sample: string }
> = {
  classes: {
    title: 'Şubeler (5-A .. 8-D)',
    columns: [
      { key: 'name', label: 'Şube Adı', required: true, aliases: ['şube', 'sube', 'şube adı', 'sınıf', 'ad', 'name'] },
      { key: 'grade', label: 'Sınıf Düzeyi', aliases: ['düzey', 'duzey', 'kademe', 'grade'] },
      { key: 'studentCount', label: 'Öğrenci Mevcudu', aliases: ['mevcut', 'öğrenci', 'ogrenci', 'sayı', 'studentcount'] },
    ],
    sample: 'Şube Adı\tSınıf Düzeyi\tÖğrenci Mevcudu\n8-A\t8. Sınıf\t28\n8-B\t8. Sınıf\t27\n7-A\t7. Sınıf\t30\n6-A\t6. Sınıf\t26',
  },
  rooms: {
    title: 'Sınav Salonları / Derslikler',
    columns: [
      { key: 'name', label: 'Salon Adı', required: true, aliases: ['salon', 'salon adı', 'derslik', 'ad', 'name'] },
      { key: 'examCapacity', label: 'Sınav Kapasitesi', required: true, aliases: ['kapasite', 'sınav kapasitesi', 'mevcut', 'examcapacity'] },
      { key: 'rows', label: 'Sıra (Satır)', aliases: ['satır', 'satir', 'sıra', 'rows'] },
      { key: 'cols', label: 'Sütun', aliases: ['sütun', 'sutun', 'cols'] },
      { key: 'floor', label: 'Kat', aliases: ['kat', 'bina', 'floor'] },
    ],
    sample: 'Salon Adı\tSınav Kapasitesi\tSatır\tSütun\tKat\nSalon 101 (6-A)\t20\t5\t4\t1. Kat\nSalon 102 (6-B)\t20\t5\t4\t1. Kat\nSalon 201 (8-A)\t24\t6\t4\t2. Kat',
  },
  courses: {
    title: 'Sınav Dersleri & Ortak Yazılılar',
    columns: [
      { key: 'name', label: 'Ders Adı', required: true, aliases: ['ders', 'ders adı', 'name'] },
      { key: 'classes', label: 'Şubeler (+ veya virgül)', required: true, aliases: ['şubeler', 'subeler', 'şube', 'sınıflar', 'classes'] },
      { key: 'durationMin', label: 'Süre (dk)', aliases: ['süre', 'sure', 'dk', 'duration'] },
      { key: 'deliveryMode', label: 'Dağıtım (Normal / Kelebek)', aliases: ['mod', 'dağıtım', 'kelebek', 'tür'] },
    ],
    sample: 'Ders Adı\tŞubeler\tSüre\tDağıtım\nMatematik\t8-A, 8-B\t40\tKelebek\nTürkçe\t8-A, 8-B\t40\tNormal\nFen Bilimleri\t7-A\t40\tNormal',
  },
};

function norm(s: string): string {
  return s.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
}

export const ExcelExamImportModal: React.FC<{
  open: boolean;
  entity: ExamImportEntity;
  panel: ExamPanelState;
  onClose: () => void;
  onApply: (nextPanel: ExamPanelState, summary: string) => Promise<void>;
}> = ({ open, entity, panel, onClose, onApply }) => {
  const spec = SPECS[entity];
  const [sourceTab, setSourceTab] = useState<'file' | 'paste'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [colMap, setColMap] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ingestRows = (parsedRows: Record<string, string>[]) => {
    setError(null);
    if (parsedRows.length === 0) {
      setError('Aktarılacak geçerli veri satırı bulunamadı.');
      setHeaders([]);
      setRows([]);
      return;
    }
    const hdrs = Object.keys(parsedRows[0]);
    setHeaders(hdrs);
    setRows(parsedRows);

    const autoMap: Record<string, string> = {};
    for (const c of spec.columns) {
      const hit = hdrs.find((h) => {
        const nh = norm(h);
        return nh === norm(c.key) || nh === norm(c.label) || c.aliases.some((a) => norm(a) === nh);
      });
      if (hit) autoMap[c.key] = hit;
    }
    setColMap(autoMap);
  };

  const parseDelimitedText = (text: string) => {
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      setError('En az 1 başlık satırı ve 1 veri satırı bulunmalıdır.');
      return;
    }
    const delim = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
    const splitCsvLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let idx = 0; idx < line.length; idx++) {
        const ch = line[idx];
        if (ch === '"') {
          if (inQuotes && line[idx + 1] === '"') {
            cur += '"';
            idx++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };
    const hdrs = splitCsvLine(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim());
    const out: Record<string, string>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cells = splitCsvLine(lines[i]);
      const obj: Record<string, string> = {};
      hdrs.forEach((h, idx) => {
        obj[h] = (cells[idx] ?? '').replace(/^"|"$/g, '').trim();
      });
      out.push(obj);
    }
    ingestRows(out);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
        parseDelimitedText(await file.text());
        return;
      }
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) {
        setError('Excel çalışma sayfası bulunamadı.');
        return;
      }
      const hdrs: string[] = [];
      const out: Record<string, string>[] = [];
      ws.eachRow((row, rowNum) => {
        const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
        if (rowNum === 1) {
          vals.forEach((v, idx) => hdrs.push(String(v ?? '').trim() || `Sütun ${idx + 1}`));
        } else {
          const obj: Record<string, string> = {};
          let hasData = false;
          hdrs.forEach((h, idx) => {
            const raw = vals[idx];
            const str =
              raw && typeof raw === 'object' && 'text' in raw
                ? String((raw as { text?: unknown }).text ?? '')
                : String(raw ?? '');
            if (str.trim()) hasData = true;
            obj[h] = str.trim();
          });
          if (hasData) out.push(obj);
        }
      });
      ingestRows(out);
    } catch {
      setError('Dosya okunamadı. Lütfen geçerli bir .xlsx veya .csv dosyası seçin.');
    }
  };

  const mappedRows = useMemo(() => {
    return rows.map((r) => {
      const item: Record<string, string> = {};
      spec.columns.forEach((c) => {
        const h = colMap[c.key];
        item[c.key] = h ? r[h] || '' : '';
      });
      return item;
    });
  }, [rows, colMap, spec.columns]);

  const handleCommit = async () => {
    if (mappedRows.length === 0) return;
    const missingRequired = spec.columns.filter((c) => c.required && !colMap[c.key]);
    if (missingRequired.length > 0) {
      setError(`Lütfen zorunlu sütunları eşleştirin: ${missingRequired.map((c) => c.label).join(', ')}`);
      return;
    }
    setBusy(true);
    try {
      if (entity === 'classes') {
        const nextClasses: ExamClass[] = [...panel.classes];
        let added = 0;
        for (const r of mappedRows) {
          const name = r.name?.trim();
          if (!name) continue;
          if (nextClasses.some((c) => norm(c.name) === norm(name))) continue;
          const gradeNum = name.match(/^([5678])/)?.[1] || '8';
          nextClasses.push({
            id: `ec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name,
            grade: r.grade?.trim() || `${gradeNum}. Sınıf`,
            studentCount: Number(r.studentCount) || 28,
          });
          added++;
        }
        await onApply({ ...panel, classes: nextClasses }, `${added} şube Excel'den aktarıldı`);
      } else if (entity === 'rooms') {
        const nextRooms: ExamRoom[] = [...panel.rooms];
        let added = 0;
        for (const r of mappedRows) {
          const name = r.name?.trim();
          if (!name) continue;
          if (nextRooms.some((rm) => norm(rm.name) === norm(name))) continue;
          const explicitRows = Number(r.rows);
          const explicitCols = Number(r.cols);
          const importedCap = Number(r.examCapacity);
          let rowsNum: number;
          let colsNum: number;
          if (explicitRows > 0 && explicitCols > 0) {
            rowsNum = Math.max(1, Math.round(explicitRows));
            colsNum = Math.max(1, Math.round(explicitCols));
          } else if (importedCap > 0) {
            colsNum = explicitCols > 0 ? Math.max(1, Math.round(explicitCols)) : 4;
            rowsNum = Math.max(1, Math.ceil(importedCap / colsNum));
          } else {
            rowsNum = 5;
            colsNum = 4;
          }
          const cap = rowsNum * colsNum;
          nextRooms.push({
            id: `er-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            code: name.slice(0, 10).toUpperCase(),
            name,
            examCapacity: cap,
            rows: rowsNum,
            cols: colsNum,
            floor: r.floor?.trim() || '1. Kat',
            active: true,
          });
          added++;
        }
        await onApply({ ...panel, rooms: nextRooms }, `${added} sınav salonu aktarıldı`);
      } else {
        const nextClasses = [...panel.classes];
        const nextCourses: ExamCourse[] = [...panel.courses];
        let added = 0;

        for (const r of mappedRows) {
          const name = r.name?.trim();
          const clsTokens = (r.classes || '')
            .split(/[,+;]/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (!name || clsTokens.length === 0) continue;

          const classIds: string[] = [];
          for (const tok of clsTokens) {
            let found = nextClasses.find((c) => norm(c.name) === norm(tok));
            if (!found) {
              const gNum = tok.match(/^([5678])/)?.[1] || '8';
              found = {
                id: `ec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: tok,
                grade: `${gNum}. Sınıf`,
                studentCount: 28,
              };
              nextClasses.push(found);
            }
            classIds.push(found.id);
          }

          const totalStudents = nextClasses
            .filter((c) => classIds.includes(c.id))
            .reduce((s, c) => s + c.studentCount, 0);
          const firstCls = nextClasses.find((c) => c.id === classIds[0]);
          const isButterfly = /kelebek/i.test(r.deliveryMode || '');

          nextCourses.push({
            id: `ek-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            code: `${name.slice(0, 3).toLocaleUpperCase('tr-TR')}-${(firstCls?.grade || '8')[0]}`,
            name,
            grade: firstCls?.grade || '8. Sınıf',
            classIds,
            commonGroup:
              classIds.length > 1 ? `${firstCls?.grade || ''} - ${name}`.trim() : undefined,
            durationMin: Number(r.durationMin) || 40,
            studentCount: totalStudents || 28,
            deliveryMode: isButterfly ? 'butterfly' : 'standard',
          });
          added++;
        }
        await onApply(
          { ...panel, classes: nextClasses, courses: nextCourses },
          `${added} sınav dersi aktarıldı`
        );
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title={`Excel / CSV Toplu Aktarım — ${spec.title}`}
      subtitle=".xlsx / .csv dosyası yükleyin veya Excel tablosundan kopyalayıp yapıştırın"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl glass-pill">
          <button
            type="button"
            onClick={() => setSourceTab('paste')}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              sourceTab === 'paste' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Excel'den Yapıştır
          </button>
          <button
            type="button"
            onClick={() => setSourceTab('file')}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              sourceTab === 'file' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Dosya Seç (.xlsx / .csv)
          </button>
        </div>

        {sourceTab === 'paste' ? (
          <div className="space-y-2">
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={spec.sample}
              className={`${inputClass} font-mono`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteText(spec.sample);
                  parseDelimitedText(spec.sample);
                }}
                className="text-xs font-semibold text-[var(--semantic-info)] hover:underline cursor-pointer"
              >
                Örnek şablonu doldur ve önizle
              </button>
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() => parseDelimitedText(pasteText)}
              >
                Tabloyu Önizle
              </GlassButton>
            </div>
          </div>
        ) : (
          <label className="block border border-dashed border-[var(--border-strong)] rounded-2xl p-6 text-center cursor-pointer hover:bg-[var(--surface-hover)] transition-colors">
            <Upload className="w-6 h-6 mx-auto text-[var(--text-secondary)] mb-2" />
            <p className="text-xs font-bold">Excel (.xlsx) veya CSV dosyası seçin</p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              Türkçe sütun başlıkları otomatik eşleştirilir
            </p>
            <input
              type="file"
              accept=".xlsx,.csv,.tsv,.txt"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border border-[var(--semantic-danger-border)] text-xs">
            {error}
          </div>
        )}

        {headers.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {spec.columns.map((col) => (
                <div key={col.key}>
                  <label className={labelClass}>
                    {col.label} {col.required ? '*' : ''}
                  </label>
                  <select
                    value={colMap[col.key] || ''}
                    onChange={(e) => setColMap((m) => ({ ...m, [col.key]: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="">— Seçilmedi —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Önizleme</span>
              <GlassBadge variant="info">{mappedRows.length} satır hazır</GlassBadge>
            </div>

            <div className="max-h-44 overflow-auto rounded-xl border border-[var(--border-glass)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--surface-subtle)]">
                  <tr>
                    {spec.columns.map((c) => (
                      <th key={c.key} className="px-2.5 py-2 font-semibold">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-glass)]">
                  {mappedRows.slice(0, 20).map((r, i) => (
                    <tr key={i}>
                      {spec.columns.map((c) => (
                        <td key={c.key} className="px-2.5 py-1.5 truncate max-w-[160px]">
                          {r[c.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <GlassButton variant="ghost" onClick={onClose}>
            Vazgeç
          </GlassButton>
          <GlassButton
            variant="primary"
            disabled={busy || mappedRows.length === 0}
            onClick={handleCommit}
          >
            {busy ? 'Aktarılıyor...' : `${mappedRows.length} Kaydı İçe Aktar`}
          </GlassButton>
        </div>
      </div>
    </GlassModal>
  );
};
