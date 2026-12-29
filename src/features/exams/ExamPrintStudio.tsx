import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ClipboardPaste,
  Copy,
  FileSpreadsheet,
  Maximize2,
  Printer,
  Settings2,
  Shuffle,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  GlassButton,
  GlassCard,
  GlassModal,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { DocTheme, ExamDocSettings, ExamPanelState, ExamTerm } from '@/types';
import { buildQrDeepLink } from '@/utils/qrPrint';
import {
  EphemeralStudent,
  formatTrFullDate,
  formatTrShortDate,
  generateButterflySeatingPlan,
  getActiveExamDates,
  getEffectiveRoomCapacity,
  getTermSlots,
} from '@/utils/examScheduler';

type PrintTemplate = 'matrix' | 'attendance' | 'seating' | 'envelopes' | 'assignment';

const A4_LANDSCAPE_W_PX = 1070;
const A4_LANDSCAPE_H_PX = 740;
const A4_PORTRAIT_W_PX = 718;
const A4_PORTRAIT_H_PX = 1040;

const THEME_PALETTES: Record<
  DocTheme,
  { stripe: string; accent: string; border: string; subtle: string }
> = {
  corporate: {
    stripe: '#0F2744',
    accent: '#0F2744',
    border: '#CBD5E1',
    subtle: '#F8FAFC',
  },
  odak: {
    stripe: '#CCFF00',
    accent: '#0D0D0F',
    border: '#D4D4D8',
    subtle: '#F4F4F5',
  },
  mono: {
    stripe: '#000000',
    accent: '#000000',
    border: '#000000',
    subtle: '#FFFFFF',
  },
};

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

function ScaledPaperSheet({
  paperWidthPx,
  paperMinHeightPx,
  previewScale,
  pageBreakAfter = false,
  children,
}: {
  paperWidthPx: number;
  paperMinHeightPx: number;
  previewScale: number;
  pageBreakAfter?: boolean;
  children: React.ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [sheetHeightPx, setSheetHeightPx] = useState(paperMinHeightPx);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const measure = () => setSheetHeightPx(Math.max(paperMinHeightPx, el.offsetHeight));
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [paperMinHeightPx]);

  return (
    <div
      className={`print-scale-wrapper mx-auto relative ${pageBreakAfter ? 'print-page-break' : ''}`}
      style={{
        width: Math.round(paperWidthPx * previewScale),
        height: Math.round(sheetHeightPx * previewScale),
      }}
    >
      <div
        className="print-scale-inner origin-top-left"
        style={{
          width: paperWidthPx,
          transform: `scale(${previewScale})`,
        }}
      >
        <div
          ref={innerRef}
          className="print-sheet bg-white text-[#0D0D0F] border border-[#CBD5E1] shadow-[0_14px_38px_rgba(0,0,0,0.22)] rounded-[3px] p-5 flex flex-col justify-between"
          style={{
            width: paperWidthPx,
            minHeight: paperMinHeightPx,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function OfficialDocHeader({
  docSettings,
  theme,
  documentTitle,
  subtitle,
  term,
  qrDataUrl,
}: {
  docSettings: ExamDocSettings;
  theme: DocTheme;
  documentTitle: string;
  subtitle?: string;
  term: ExamTerm;
  qrDataUrl: string;
}) {
  const pal = THEME_PALETTES[theme];
  const todayTr = new Date().toLocaleDateString('tr-TR');

  return (
    <div className="mb-3">
      <div style={{ height: 4, backgroundColor: pal.stripe }} className="w-full mb-2.5" />
      <div
        className="flex items-start justify-between gap-3 pb-2.5 border-b"
        style={{ borderColor: pal.border }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-[#0D0D0F] text-white flex items-center justify-center shrink-0">
            <BrandLogo variant="mark" size="sm" />
          </div>
          <div className="min-w-0">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">
              {docSettings.governorateTitle}
            </div>
            <div className="text-[15px] font-extrabold leading-tight" style={{ color: pal.accent }}>
              {docSettings.schoolTitle}
            </div>
            <div className="text-[12px] font-bold text-[#111113] mt-0.5">{documentTitle}</div>
            {subtitle && <div className="text-[10.5px] text-[#575761]">{subtitle}</div>}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="px-2.5 py-1.5 rounded border text-right text-[9.5px] leading-snug tabular-nums"
            style={{ borderColor: pal.border, backgroundColor: pal.subtle }}
          >
            <div className="font-bold text-[#0D0D0F]">
              {term.academicYear} • {term.semester}
            </div>
            <div className="text-[#575761]">
              {term.examKind} ({term.versionLabel})
            </div>
            <div className="text-[#575761]">Tarih: {todayTr}</div>
          </div>
          {qrDataUrl && (
            <div
              className="p-1 rounded border bg-white flex flex-col items-center"
              style={{ borderColor: pal.border }}
            >
              <img src={qrDataUrl} alt="Canlı Takvim QR" className="w-11 h-11" />
              <span className="text-[6.5px] font-mono text-[#575761] mt-0.5">Canlı Takvim</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OfficialDocFooter({
  docSettings,
  theme,
  showRules = true,
  showSignatories = true,
  pageLabel = 'Sayfa 1 / 1',
}: {
  docSettings: ExamDocSettings;
  theme: DocTheme;
  showRules?: boolean;
  showSignatories?: boolean;
  pageLabel?: string;
}) {
  const pal = THEME_PALETTES[theme];
  return (
    <div
      className="mt-3 pt-2.5 border-t space-y-2.5 print-avoid-break"
      style={{ borderColor: pal.border }}
    >
      {showRules && docSettings.rulesText && (
        <div
          className="p-2 rounded border text-[8.8px] leading-snug text-[#334155] whitespace-pre-line"
          style={{ borderColor: pal.border, backgroundColor: pal.subtle }}
        >
          <div className="font-bold text-[#0D0D0F] mb-0.5 uppercase tracking-wider text-[8.5px]">
            Sınav Kuralları ve Hatırlatmalar
          </div>
          {docSettings.rulesText}
        </div>
      )}

      {showSignatories && docSettings.signatories.length > 0 && (
        <div
          className="grid gap-3 pt-2 text-center"
          style={{
            gridTemplateColumns: `repeat(${docSettings.signatories.length}, minmax(0, 1fr))`,
          }}
        >
          {docSettings.signatories.map((sig, idx) => (
            <div key={idx} className="space-y-4">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#575761]">
                {sig.role}
              </div>
              <div className="pt-1.5 border-t border-[#94A3B8] mx-3">
                <div className="text-[10px] font-bold text-[#0D0D0F]">{sig.name}</div>
                <div className="text-[9px] text-[#575761]">{sig.title}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-[8.5px] text-[#64748B] pt-0.5">
        <span>Turgut Özal Ortaokulu Resmi Sınav Evrakı • Pursaklar / Ankara</span>
        <span className="tabular-nums font-semibold">{pageLabel}</span>
      </div>
    </div>
  );
}

export const ExamPrintStudio: React.FC<{
  panel: ExamPanelState;
  activeTerm: ExamTerm;
  onSavePanel: (next: ExamPanelState, msg?: string) => Promise<void>;
}> = ({ panel, activeTerm, onSavePanel }) => {
  const { state, notify, ensureQrTokensBatch } = useApp();
  const [template, setTemplate] = useState<PrintTemplate>('matrix');
  const docSettings: ExamDocSettings = panel.docSettings || {
    governorateTitle: 'T.C. PURSAKLAR KAYMAKAMLIĞI',
    schoolTitle: 'Turgut Özal Ortaokulu Müdürlüğü',
    defaultDocTheme: 'corporate',
    rulesText:
      '1. Öğrenciler sınav saatinden en az 10 dakika önce kendi sınav salonlarında hazır bulunur.\n2. Kelebek sistemli sınavlarda salon kapı listesi ve sıra numaralarına uyulması zorunludur.',
    signatories: [
      { role: 'Sınav Komisyonu', name: 'Ölçme ve Değerlendirme', title: 'Komisyon Üyesi' },
      { role: 'Kontrol Eden', name: 'Müdür Yardımcısı', title: 'Sınav Koordinasyon' },
      { role: 'Uygundur', name: 'Okul Müdürü', title: 'Turgut Özal Ortaokulu' },
    ],
    availabilityLocked: false,
  };

  const [docTheme, setDocTheme] = useState<DocTheme>(docSettings.defaultDocTheme || 'corporate');
  const [classFilterId, setClassFilterId] = useState<string>('');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>('');
  const [combineButterflyWindow, setCombineButterflyWindow] = useState(true);
  const [envelopePerPage, setEnvelopePerPage] = useState<2 | 4>(4);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('all');

  // Ephemeral KVKK-safe student list (browser memory only, never persisted to server!)
  const [ephemeralStudents, setEphemeralStudents] = useState<EphemeralStudent[]>([]);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentPasteText, setStudentPasteText] = useState('');

  // Doc settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [govTitle, setGovTitle] = useState(docSettings.governorateTitle);
  const [schTitle, setSchTitle] = useState(docSettings.schoolTitle);
  const [rulesDraft, setRulesDraft] = useState(docSettings.rulesText);
  const [sigsDraft, setSigsDraft] = useState(docSettings.signatories);

  // Responsive preview zoom
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(860);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [qrDataUrl, setQrDataUrl] = useState('');

  const termSlots = useMemo(
    () =>
      getTermSlots(panel, activeTerm.id).sort((a, b) =>
        a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
      ),
    [panel, activeTerm.id]
  );

  useEffect(() => {
    if (termSlots.length > 0 && !termSlots.some((s) => s.id === selectedSlotKey)) {
      setSelectedSlotKey(termSlots[0].id);
    }
  }, [termSlots, selectedSlotKey]);

  useEffect(() => {
    const publicUrl = `${window.location.origin}/p/${activeTerm.publicCode || 'AKTIF'}`;
    QRCode.toDataURL(publicUrl, { width: 120, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [activeTerm.publicCode]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(Math.max(300, el.clientWidth - 24));
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const paperW = template === 'matrix' ? A4_LANDSCAPE_W_PX : A4_PORTRAIT_W_PX;
  const paperH = template === 'matrix' ? A4_LANDSCAPE_H_PX : A4_PORTRAIT_H_PX;
  const fitScale = Math.min(1, Math.max(0.28, stageWidth / paperW));
  const previewScale = zoomMode === 'fit' ? fitScale : zoomMode;

  const activeDates = useMemo(() => getActiveExamDates(activeTerm), [activeTerm]);
  const sessions =
    activeTerm.sessionTimes && activeTerm.sessionTimes.length > 0
      ? activeTerm.sessionTimes
      : ['08:30', '10:10', '11:50', '13:20'];

  const filteredSlots = useMemo(() => {
    if (!classFilterId) return termSlots;
    return termSlots.filter((s) => {
      const c = panel.courses.find((x) => x.id === s.courseId);
      return c?.classIds.includes(classFilterId);
    });
  }, [termSlots, classFilterId, panel.courses]);

  const activeSlot = termSlots.find((s) => s.id === selectedSlotKey) || termSlots[0] || null;

  // For Butterfly / Door / Seating: combine same-window slots ONLY when active exam & sibling exams are in butterfly mode
  const targetButterflySlots = useMemo(() => {
    if (!activeSlot) return [];
    const activeCourse = panel.courses.find((c) => c.id === activeSlot.courseId);
    if (!combineButterflyWindow || activeCourse?.deliveryMode !== 'butterfly') {
      return [activeSlot];
    }
    return termSlots.filter((s) => {
      if (s.date !== activeSlot.date || s.time !== activeSlot.time) return false;
      const sc = panel.courses.find((c) => c.id === s.courseId);
      return sc?.deliveryMode === 'butterfly';
    });
  }, [activeSlot, combineButterflyWindow, termSlots, panel.courses]);

  const effectiveStudents = useMemo<EphemeralStudent[]>(() => {
    if (ephemeralStudents.length > 0) return ephemeralStudents;
    return (state.students || []).map((s) => ({
      className: s.className,
      studentNo: s.studentNo,
      fullName: s.fullName,
      frontRowPreferred: s.frontRowPreferred,
    }));
  }, [ephemeralStudents, state.students]);

  const butterflyPlans = useMemo(
    () =>
      generateButterflySeatingPlan(
        targetButterflySlots,
        panel,
        state.users,
        effectiveStudents
      ),
    [targetButterflySlots, panel, state.users, effectiveStudents]
  );

  // Parse ephemeral student list (Şube | Öğrenci No | Ad Soyad)
  const applyStudentPaste = (raw: string) => {
    const lines = raw
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: EphemeralStudent[] = [];
    lines.forEach((line, idx) => {
      const cols = line.split(/[\t;,]/).map((c) => c.replace(/^"|"$/g, '').trim());
      if (idx === 0 && /şube|sube|numara|öğrenci/i.test(cols[0] || '')) return;
      if (cols.length >= 3 && cols[0] && cols[2]) {
        parsed.push({ className: cols[0], studentNo: cols[1] || String(idx + 1), fullName: cols[2] });
      } else if (cols.length === 2 && cols[0] && cols[1]) {
        parsed.push({ className: cols[0], studentNo: String(idx + 1), fullName: cols[1] });
      }
    });
    if (parsed.length === 0) {
      notify('Geçerli satır bulunamadı', 'Format: 8-A [Tab/;] 142 [Tab/;] Ad Soyad', 'normal', 'warning');
      return;
    }
    setEphemeralStudents(parsed);
    setStudentModalOpen(false);
    notify(
      `${parsed.length} öğrenci kelebek listesine aktarıldı`,
      'KVKK gereği yalnızca tarayıcı belleğinde tutulur, sunucuya kaydedilmez.',
      'normal',
      'success'
    );
  };

  const handleStudentExcelFile = async (file?: File) => {
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt')) {
      applyStudentPaste(await file.text());
      return;
    }
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await file.arrayBuffer());
      const ws = wb.worksheets[0];
      if (!ws) return;
      const rows: string[] = [];
      ws.eachRow((row) => {
        const vals = (Array.isArray(row.values) ? row.values.slice(1) : []).map((v) =>
          String(v ?? '').trim()
        );
        if (vals.filter(Boolean).length >= 2) rows.push(vals.join('\t'));
      });
      applyStudentPaste(rows.join('\n'));
    } catch {
      notify('Dosya okunamadı', 'Geçerli bir .xlsx veya .csv seçin.', 'normal', 'danger');
    }
  };

  const exportFormattedExcel = async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Turgut Özal Ortaokulu';
    const ws = wb.addWorksheet('Sınav Programı', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
    });

    ws.mergeCells('A1:G1');
    const titleCell = ws.getCell('A1');
    titleCell.value = `${docSettings.governorateTitle} — ${docSettings.schoolTitle} (${activeTerm.title})`;
    titleCell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2744' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    ws.getRow(1).height = 28;

    const headerRow = ws.addRow([
      'Tarih',
      'Saat',
      'Sınav Dersi',
      'Şubeler',
      'Dağıtım / Mevcut',
      'Salonlar',
      'Gözetmen Öğretmenler',
    ]);
    headerRow.eachCell((c) => {
      c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
      c.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    filteredSlots.forEach((s, idx) => {
      const course = panel.courses.find((c) => c.id === s.courseId);
      const clsStr = (course?.classIds || [])
        .map((id) => panel.classes.find((x) => x.id === id)?.name)
        .filter(Boolean)
        .join(', ');
      const rmStr = s.roomIds
        .map((id) => panel.rooms.find((x) => x.id === id)?.name)
        .filter(Boolean)
        .join(' / ');
      const invStr = s.invigilatorIds
        .map((id) => state.users.find((x) => x.id === id)?.name)
        .filter(Boolean)
        .join(' / ');

      const row = ws.addRow([
        formatTrShortDate(s.date),
        s.time,
        course?.name || '',
        clsStr,
        `${course?.deliveryMode === 'butterfly' ? 'Kelebek' : 'Standart'} (${course?.studentCount || 0} öğr.)`,
        rmStr || '—',
        invStr || '—',
      ]);
      row.eachCell((cell) => {
        cell.font = { size: 10 };
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (idx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
      });
    });

    ws.columns = [
      { width: 16 },
      { width: 9 },
      { width: 24 },
      { width: 22 },
      { width: 20 },
      { width: 26 },
      { width: 28 },
    ];

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Turgut_Ozal_${activeTerm.examKind.replace(/\s+/g, '_')}_Programi.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyWhatsAppAnnouncement = () => {
    const publicUrl = `${window.location.origin}/p/${activeTerm.publicCode}`;
    const lines = [
      `📢 *TURGUT ÖZAL ORTAOKULU — ${activeTerm.title}*`,
      `🔗 Canlı Takvim: ${publicUrl}`,
      '',
      ...filteredSlots.map((s) => {
        const c = panel.courses.find((x) => x.id === s.courseId);
        const cls = (c?.classIds || [])
          .map((id) => panel.classes.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        const rms = s.roomIds
          .map((id) => panel.rooms.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        const invs = s.invigilatorIds
          .map((id) => state.users.find((x) => x.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        return `• ${formatTrShortDate(s.date)} ${s.time} | ${cls} - ${c?.name || ''} | Salon: ${rms || '—'} | Gözetmen: ${invs || 'Atanmadı'}`;
      }),
    ].join('\n');
    navigator.clipboard.writeText(lines);
    notify('WhatsApp / Duyuru metni kopyalandı', undefined, 'normal', 'success');
  };

  // Envelope cards across term (each envelope has a real scannable 2-stage QR token!)
  const [envelopeQrMap, setEnvelopeQrMap] = useState<Record<string, string>>({});

  const envelopeCards = useMemo(() => {
    return filteredSlots.flatMap((s) => {
      const c = panel.courses.find((x) => x.id === s.courseId);
      if (!c) return [];
      const clsStr = c.classIds
        .map((cid) => panel.classes.find((x) => x.id === cid)?.name)
        .filter(Boolean)
        .join(', ');
      const allocs =
        s.allocations && s.allocations.length > 0
          ? s.allocations
          : s.roomIds.map((rid) => ({ roomId: rid, allocatedCount: c.studentCount }));
      return allocs.map((a, idx) => {
        const rm = panel.rooms.find((r) => r.id === a.roomId);
        const invId =
          s.invigilators?.find((iv) => iv.roomId === a.roomId)?.teacherId ||
          s.invigilatorIds[idx];
        const inv = state.users.find((u) => u.id === invId);
        const targetId = `${s.id}::${a.roomId || idx}`;
        const roomLabel = rm ? `${rm.name} (${rm.floor})` : 'Atanmadı';
        const existingToken =
          state.qrTokens.find((q) => q.kind === 'exam_envelope' && q.targetId === targetId) ||
          state.qrTokens.find((q) => q.kind === 'exam_envelope' && q.targetId === s.id);
        return {
          key: `${s.id}-${a.roomId}-${idx}`,
          slotId: s.id,
          targetId,
          qrCode: existingToken?.code,
          courseName: c.name,
          classesLabel: clsStr,
          date: s.date,
          time: s.time,
          durationMin: s.durationMin || c.durationMin || 40,
          roomName: roomLabel,
          allocatedCount: a.allocatedCount,
          invigilatorName: inv?.name || 'Atanmadı',
          butterfly: c.deliveryMode === 'butterfly',
        };
      });
    });
  }, [filteredSlots, panel, state.users, state.qrTokens]);

  const attemptedEnvelopeIdsRef = useRef<Set<string>>(new Set());

  // Provision real server QR tokens for all envelopes in safe chunks (prevents infinite loop on >150 envelopes)
  useEffect(() => {
    if (template !== 'envelopes' || envelopeCards.length === 0) return;
    const missing = envelopeCards.filter(
      (card) => !card.qrCode && !attemptedEnvelopeIdsRef.current.has(card.targetId)
    );
    if (missing.length === 0) return;
    missing.forEach((c) => attemptedEnvelopeIdsRef.current.add(c.targetId));
    let cancelled = false;
    (async () => {
      for (let i = 0; i < missing.length; i += 120) {
        if (cancelled) break;
        const slice = missing.slice(i, i + 120);
        try {
          await ensureQrTokensBatch(
            slice.map((card) => ({
              kind: 'exam_envelope' as const,
              targetId: card.targetId,
              label: `Sınav Zarfı: ${card.courseName} (${card.classesLabel}) • ${card.roomName}`,
            }))
          );
        } catch {
          // stop retrying automatically to prevent error loops
          break;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [template, envelopeCards, ensureQrTokensBatch]);

  // Render QR PNG data URLs for envelope cards
  useEffect(() => {
    if (template !== 'envelopes') return;
    let cancelled = false;
    const withCodes = envelopeCards.filter((c) => Boolean(c.qrCode));
    Promise.all(
      withCodes.map(async (c) => {
        const url = buildQrDeepLink(c.qrCode!);
        const img = await QRCode.toDataURL(url, { width: 140, margin: 1 });
        return [c.targetId, img] as const;
      })
    )
      .then((entries) => {
        if (!cancelled) {
          setEnvelopeQrMap(Object.fromEntries(entries));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [template, envelopeCards]);

  const envelopePages = useMemo(
    () => chunkArray(envelopeCards, envelopePerPage),
    [envelopeCards, envelopePerPage]
  );

  const assignedTeachers = useMemo(() => {
    return state.users.filter((u) =>
      termSlots.some((s) => s.invigilatorIds.includes(u.id))
    );
  }, [state.users, termSlots]);

  const targetAssignmentTeachers =
    selectedTeacherId === 'all'
      ? assignedTeachers
      : assignedTeachers.filter((t) => t.id === selectedTeacherId);

  const pal = THEME_PALETTES[docTheme];

  return (
    <div className="space-y-4">
      <style media="print">{`
        @page {
          size: A4 ${template === 'matrix' ? 'landscape' : 'portrait'};
          margin: ${template === 'matrix' ? '7mm' : '10mm'};
        }
      `}</style>

      {/* Control Toolbar (no-print) */}
      <GlassCard className="no-print space-y-3">
        <div className="flex flex-col gap-2.5">
          <div className="w-full min-w-0">
            <SegmentedRail
              value={template}
              onChange={setTemplate}
              fadeRight={false}
              className="flex-wrap sm:flex-nowrap"
              items={[
                { id: 'matrix', label: 'A4 Sınav Takvimi' },
                { id: 'attendance', label: 'Kelebek Kapı & Yoklama' },
                { id: 'seating', label: 'Kelebek Sıra Krokisi' },
                { id: 'envelopes', label: 'Zarf Etiketleri', badge: envelopeCards.length },
                { id: 'assignment', label: 'Görevlendirme Tebliğ' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <GlassButton size="sm" variant="secondary" onClick={() => setSettingsOpen(true)}>
              <Settings2 className="w-3.5 h-3.5" />
              Başlık & İmza
            </GlassButton>
            <GlassButton size="sm" variant="secondary" onClick={copyWhatsAppAnnouncement}>
              <Copy className="w-3.5 h-3.5" />
              WhatsApp
            </GlassButton>
            <GlassButton size="sm" variant="secondary" onClick={exportFormattedExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel (.xlsx)
            </GlassButton>
            <GlassButton size="sm" variant="primary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              A4 PDF Yazdır
            </GlassButton>
          </div>
        </div>

        {/* Contextual Controls Bar */}
        <div className="pt-2.5 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={docTheme}
              onChange={(e) => setDocTheme(e.target.value as DocTheme)}
              aria-label="Belge Teması"
              className={`${inputClass} !w-auto min-w-[165px]`}
            >
              <option value="corporate">MEB Kurumsal Lacivert</option>
              <option value="odak">Turgut Özal Odak</option>
              <option value="mono">Ekonomik Siyah/Beyaz</option>
            </select>

            {(template === 'matrix' || template === 'envelopes') && (
              <select
                value={classFilterId}
                onChange={(e) => setClassFilterId(e.target.value)}
                aria-label="Şube Filtresi"
                className={`${inputClass} !w-auto min-w-[160px]`}
              >
                <option value="">Tüm Şubeler ({panel.classes.length})</option>
                {panel.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Sadece {c.name}
                  </option>
                ))}
              </select>
            )}

            {(template === 'attendance' || template === 'seating') && termSlots.length > 0 && (
              <>
                <select
                  value={activeSlot?.id || ''}
                  onChange={(e) => setSelectedSlotKey(e.target.value)}
                  aria-label="Sınav Oturumu Seçin"
                  className={`${inputClass} !w-auto max-w-xs`}
                >
                  {termSlots.map((s) => {
                    const c = panel.courses.find((x) => x.id === s.courseId);
                    return (
                      <option key={s.id} value={s.id}>
                        {formatTrShortDate(s.date)} {s.time} — {c?.name}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={() => setCombineButterflyWindow((v) => !v)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                    combineButterflyWindow
                      ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/15'
                      : 'glass-pill text-[var(--text-secondary)]'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Aynı Saatteki Şubeleri Kelebek Karma Yap
                </button>

                <GlassButton
                  size="sm"
                  variant="secondary"
                  onClick={() => setStudentModalOpen(true)}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  {ephemeralStudents.length > 0
                    ? `Öğrenci Listesi (${ephemeralStudents.length})`
                    : 'Öğrenci Ad/No Yapıştır (Ops.)'}
                </GlassButton>
                {ephemeralStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEphemeralStudents([])}
                    title="Geçici öğrenci listesini temizle"
                    className="p-2 rounded-xl glass-pill text-[var(--semantic-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}

            {template === 'envelopes' && (
              <select
                value={envelopePerPage}
                onChange={(e) => setEnvelopePerPage(Number(e.target.value) as 2 | 4)}
                className={`${inputClass} !w-auto`}
              >
                <option value={4}>A4 Başına 4 Etiket</option>
                <option value={2}>A4 Başına 2 Büyük Etiket</option>
              </select>
            )}

            {template === 'assignment' && (
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className={`${inputClass} !w-auto`}
              >
                <option value="all">Tüm Görevli Öğretmenler ({assignedTeachers.length})</option>
                {assignedTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Zoom Bar */}
          <div className="flex items-center gap-1 glass-pill rounded-xl p-1">
            <button
              type="button"
              onClick={() => setZoomMode('fit')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                zoomMode === 'fit' ? 'bg-[#CCFF00] text-[#0A0A0A]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Maximize2 className="w-3 h-3 inline mr-1" />
              Sığdır (%{Math.round(previewScale * 100)})
            </button>
            <button
              type="button"
              onClick={() => setZoomMode(Math.max(0.35, Number((previewScale - 0.15).toFixed(2))))}
              aria-label="Uzaklaştır"
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomMode(Math.min(1.15, Number((previewScale + 0.15).toFixed(2))))}
              aria-label="Yakınlaştır"
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </GlassCard>

      {/* CAPACITY OVERFLOW WARNING BANNER FOR BUTTERFLY / ATTENDANCE SHEETS */}
      {(template === 'attendance' || template === 'seating') &&
        (butterflyPlans[0]?.unplacedCount || 0) > 0 && (
          <div className="no-print rounded-2xl border border-[var(--semantic-danger)]/40 bg-[var(--semantic-danger-bg)] px-4 py-3 text-xs text-[var(--semantic-danger)] font-semibold">
            Dikkat: Seçili sınav salonlarının toplam kapasitesi yetersiz olduğu için{' '}
            <strong>{butterflyPlans[0].unplacedCount} öğrenci</strong> oturma planına yerleştirilemedi.
            Lütfen bu oturuma ek sınav salonu tanımlayın.
          </div>
        )}

      {/* A4 PREVIEW STAGE (ZERO HORIZONTAL CUTOFF ON IPHONE / ANDROID!) */}
      <div
        ref={stageRef}
        className="w-full rounded-3xl bg-[#18181D]/10 dark:bg-black/40 border border-[var(--border-glass)] p-3 sm:p-6 touch-scroll-x space-y-6 print:bg-transparent print:border-0 print:p-0 print:overflow-visible"
      >
        {/* TEMPLATE 1: A4 LANDSCAPE EXAM MATRIX */}
        {template === 'matrix' && (
          <ScaledPaperSheet
            paperWidthPx={paperW}
            paperMinHeightPx={paperH}
            previewScale={previewScale}
          >
            <div>
              <OfficialDocHeader
                docSettings={docSettings}
                theme={docTheme}
                documentTitle={activeTerm.title}
                subtitle={
                  classFilterId
                    ? `${panel.classes.find((c) => c.id === classFilterId)?.name || ''} Şubesi Resmi Sınav Takvimi`
                    : 'Tüm Sınıflar Resmi Sınav ve Gözetmenlik Programı'
                }
                term={activeTerm}
                qrDataUrl={qrDataUrl}
              />

              <table className="print-table-fixed text-[10px] border-collapse">
                <thead>
                  <tr style={{ backgroundColor: pal.accent, color: '#FFFFFF' }}>
                    <th className="p-2 border text-left w-[72px]" style={{ borderColor: pal.border }}>
                      Saat
                    </th>
                    {activeDates.map((d) => (
                      <th
                        key={d}
                        className="p-2 border text-center font-bold"
                        style={{ borderColor: pal.border }}
                      >
                        {formatTrShortDate(d)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((sess) => (
                    <tr key={sess}>
                      <td
                        className="p-2 border font-mono font-bold tabular-nums align-middle text-center"
                        style={{ borderColor: pal.border, backgroundColor: pal.subtle }}
                      >
                        {sess}
                      </td>
                      {activeDates.map((d) => {
                        const cellSlots = filteredSlots.filter(
                          (s) => s.date === d && s.time === sess
                        );
                        return (
                          <td
                            key={d}
                            className="p-1.5 border align-top space-y-1.5"
                            style={{ borderColor: pal.border }}
                          >
                            {cellSlots.map((s) => {
                              const c = panel.courses.find((x) => x.id === s.courseId);
                              const clsNames = (c?.classIds || [])
                                .map((id) => panel.classes.find((x) => x.id === id)?.name)
                                .filter(Boolean)
                                .join(', ');
                              const rmNames = s.roomIds
                                .map((id) => panel.rooms.find((x) => x.id === id)?.name)
                                .filter(Boolean)
                                .join(' / ');
                              const invNames = s.invigilatorIds
                                .map((id) => state.users.find((x) => x.id === id)?.name)
                                .filter(Boolean)
                                .join(', ');
                              return (
                                <div
                                  key={s.id}
                                  className="p-1.5 rounded border text-[9px] leading-snug"
                                  style={{
                                    borderColor: pal.border,
                                    backgroundColor: pal.subtle,
                                  }}
                                >
                                  <div className="font-extrabold text-[#0D0D0F]">
                                    {c?.name} ({clsNames})
                                  </div>
                                  <div className="text-[#334155] font-medium">
                                    Salon: {rmNames || '—'}
                                  </div>
                                  {invNames && (
                                    <div className="text-[#64748B]">Gözetmen: {invNames}</div>
                                  )}
                                </div>
                              );
                            })}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <OfficialDocFooter docSettings={docSettings} theme={docTheme} />
          </ScaledPaperSheet>
        )}

        {/* TEMPLATE 2: KELEBEK & SALON KAPI / YOKLAMA TUTANAĞI */}
        {template === 'attendance' && (
          <>
            {butterflyPlans.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
                Yoklama tutanağı üretmek için önce Sınav Stüdyosu'ndan sınav oturumu planlayın.
              </div>
            ) : (
              butterflyPlans.flatMap((plan, pIdx) => {
                const pages = chunkArray(plan.studentsList, 25);
                return pages.map((chunk, cIdx) => {
                  const isLastSheet =
                    pIdx === butterflyPlans.length - 1 && cIdx === pages.length - 1;
                  return (
                    <ScaledPaperSheet
                      key={`${plan.room.id}-${cIdx}`}
                      paperWidthPx={A4_PORTRAIT_W_PX}
                      paperMinHeightPx={A4_PORTRAIT_H_PX}
                      previewScale={previewScale}
                      pageBreakAfter={!isLastSheet}
                    >
                      <div>
                        <OfficialDocHeader
                          docSettings={docSettings}
                          theme={docTheme}
                          documentTitle={`SALON KAPI VE YOKLAMA TUTANAĞI — ${plan.room.name}`}
                          subtitle={`${
                            activeSlot ? `${formatTrFullDate(activeSlot.date)} • Saat ${activeSlot.time}` : ''
                          } • Gözetmen: ${plan.invigilatorNames.join(', ') || '________________'}`}
                          term={activeTerm}
                          qrDataUrl={qrDataUrl}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[9.5px] text-[#334155]">
                          <span>
                            <strong>Salon Dağılımı:</strong>{' '}
                            {plan.classCounts.map((cc) => `${cc.className} (${cc.count} öğr.)`).join(' + ')}
                          </span>
                          <span>
                            <strong>Toplam Öğrenci:</strong> {plan.studentsList.length} (Kapasite: {getEffectiveRoomCapacity(plan.room)})
                          </span>
                        </div>

                        <table className="w-full text-[9.5px] border-collapse">
                          <thead>
                            <tr style={{ backgroundColor: pal.accent, color: '#FFFFFF' }}>
                              <th className="p-1.5 border w-12 text-center" style={{ borderColor: pal.border }}>
                                Sıra
                              </th>
                              <th className="p-1.5 border w-16 text-center" style={{ borderColor: pal.border }}>
                                Şube
                              </th>
                              <th className="p-1.5 border w-24 text-left" style={{ borderColor: pal.border }}>
                                Öğr. No
                              </th>
                              <th className="p-1.5 border text-left" style={{ borderColor: pal.border }}>
                                Adı Soyadı
                              </th>
                              <th className="p-1.5 border w-28 text-left" style={{ borderColor: pal.border }}>
                                Sınav Dersi
                              </th>
                              <th className="p-1.5 border w-28 text-center" style={{ borderColor: pal.border }}>
                                Öğrenci İmza
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {chunk.map((st) => (
                              <tr key={st.seatNumber}>
                                <td
                                  className="p-1.5 border text-center font-bold tabular-nums"
                                  style={{ borderColor: pal.border }}
                                >
                                  {st.seatNumber}
                                </td>
                                <td
                                  className="p-1.5 border text-center font-bold"
                                  style={{ borderColor: pal.border }}
                                >
                                  {st.className}
                                </td>
                                <td
                                  className="p-1.5 border font-mono tabular-nums"
                                  style={{ borderColor: pal.border }}
                                >
                                  {st.isPlaceholder ? '________' : st.studentNo}
                                </td>
                                <td className="p-1.5 border" style={{ borderColor: pal.border }}>
                                  {st.isPlaceholder ? '' : st.fullName}
                                </td>
                                <td className="p-1.5 border" style={{ borderColor: pal.border }}>
                                  {st.courseName}
                                </td>
                                <td className="p-1.5 border" style={{ borderColor: pal.border }} />
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="mt-3 pt-2 border-t text-[9.5px] space-y-2" style={{ borderColor: pal.border }}>
                        <div className="grid grid-cols-3 gap-3 p-2 rounded border" style={{ borderColor: pal.border, backgroundColor: pal.subtle }}>
                          <div>Sınava Giren Öğrenci: ______</div>
                          <div>Sınava Girmeyen: ______</div>
                          <div>Teslim Edilen Kağıt: ______</div>
                        </div>
                        <div className="flex justify-between pt-3">
                          <span>Gözetmen Öğretmen Ad Soyad / İmza: ________________________</span>
                          <span>Salon: {plan.room.name} ({cIdx + 1}/{pages.length})</span>
                        </div>
                      </div>
                    </ScaledPaperSheet>
                  );
                });
              })
            )}
          </>
        )}

        {/* TEMPLATE 3: KELEBEK / SALON SIRA OTURMA KROKİSİ */}
        {template === 'seating' && (
          <>
            {butterflyPlans.map((plan, idx) => (
              <ScaledPaperSheet
                key={plan.room.id}
                paperWidthPx={A4_PORTRAIT_W_PX}
                paperMinHeightPx={A4_PORTRAIT_H_PX}
                previewScale={previewScale}
                pageBreakAfter={idx < butterflyPlans.length - 1}
              >
                <div>
                  <OfficialDocHeader
                    docSettings={docSettings}
                    theme={docTheme}
                    documentTitle={`KELEBEK SIRA OTURMA KROKİSİ — ${plan.room.name}`}
                    subtitle={`${
                      activeSlot ? `${formatTrFullDate(activeSlot.date)} • Saat ${activeSlot.time}` : ''
                    } • Düzen: ${plan.room.rows} Sıra × ${plan.room.cols} Sütun`}
                    term={activeTerm}
                    qrDataUrl={qrDataUrl}
                  />

                  <div
                    className="mb-3 py-1.5 px-4 rounded text-center text-[10px] font-bold uppercase tracking-widest"
                    style={{ backgroundColor: pal.accent, color: '#FFFFFF' }}
                  >
                    ÖĞRETMEN KÜRSÜSÜ VE YAZI TAHTASI
                  </div>

                  <div
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(1, plan.room.cols)}, minmax(0, 1fr))`,
                    }}
                  >
                    {plan.seats.map((seat, sIdx) => (
                      <div
                        key={sIdx}
                        className="p-2 rounded border min-h-[64px] flex flex-col justify-between"
                        style={{
                          borderColor: pal.border,
                          backgroundColor: seat ? pal.subtle : '#FFFFFF',
                        }}
                      >
                        {seat ? (
                          <>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#0D0D0F] text-white">
                                Sıra {seat.seatNumber}
                              </span>
                              <span className="text-[10px] font-extrabold" style={{ color: pal.accent }}>
                                {seat.className}
                              </span>
                            </div>
                            <div className="mt-1">
                              <div className="text-[9.5px] font-bold text-[#0D0D0F] truncate">
                                {seat.isPlaceholder ? seat.studentNo : seat.fullName}
                              </div>
                              <div className="text-[8.5px] text-[#64748B] truncate">
                                {!seat.isPlaceholder ? `No: ${seat.studentNo} • ` : ''}
                                {seat.courseName}
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="text-[9px] text-[#94A3B8] text-center my-auto">Boş Sıra</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <OfficialDocFooter
                  docSettings={docSettings}
                  theme={docTheme}
                  showRules={false}
                  pageLabel={`Salon ${idx + 1} / ${butterflyPlans.length}`}
                />
              </ScaledPaperSheet>
            ))}
          </>
        )}

        {/* TEMPLATE 4: SINAV EVRAK ZARFI ETİKETLERİ (2 OR 4 PER A4) */}
        {template === 'envelopes' && (
          <>
            {envelopePages.map((pageCards, pIdx) => (
              <ScaledPaperSheet
                key={pIdx}
                paperWidthPx={A4_PORTRAIT_W_PX}
                paperMinHeightPx={A4_PORTRAIT_H_PX}
                previewScale={previewScale}
                pageBreakAfter={pIdx < envelopePages.length - 1}
              >
                <div
                  className={`grid gap-4 flex-1 ${
                    envelopePerPage === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1 grid-rows-2'
                  }`}
                >
                  {pageCards.map((card) => (
                    <div
                      key={card.key}
                      className="p-4 rounded-lg border-2 border-dashed flex flex-col justify-between"
                      style={{ borderColor: pal.accent }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 pb-1.5 border-b" style={{ borderColor: pal.border }}>
                          <div className="min-w-0">
                            <div className="text-[9px] font-bold uppercase tracking-wider text-[#64748B]">
                              {docSettings.governorateTitle} • {docSettings.schoolTitle}
                            </div>
                            <div
                              className="text-[13px] font-extrabold uppercase mt-0.5"
                              style={{ color: pal.accent }}
                            >
                              SINAV EVRAK ZARFI ETİKETİ
                            </div>
                          </div>
                          {card.qrCode && envelopeQrMap[card.targetId] && (
                            <div className="flex flex-col items-center shrink-0 border rounded p-1 bg-white" style={{ borderColor: pal.border }}>
                              <img
                                src={envelopeQrMap[card.targetId]}
                                alt={`Zarf QR ${card.qrCode}`}
                                className="w-16 h-16 block"
                              />
                              <span className="text-[8px] font-extrabold tracking-widest mt-0.5 text-[#0D0D0F]">
                                {card.qrCode}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 space-y-1.5 text-[11px]">
                          <div>
                            <strong>Sınav Dersi:</strong> {card.courseName}
                          </div>
                          <div>
                            <strong>Şubeler:</strong> {card.classesLabel}
                            {card.butterfly ? ' (Kelebek)' : ''}
                          </div>
                          <div className="tabular-nums">
                            <strong>Tarih / Saat:</strong> {formatTrFullDate(card.date)} •{' '}
                            <strong>{card.time}</strong> ({card.durationMin} dk)
                          </div>
                          <div>
                            <strong>Sınav Salonu:</strong> {card.roomName}
                          </div>
                          <div className="tabular-nums">
                            <strong>Soru Kağıdı Adedi:</strong> {card.allocatedCount} Adet
                          </div>
                          <div>
                            <strong>Salon Gözetmeni:</strong> {card.invigilatorName}
                          </div>
                        </div>
                      </div>

                      <div
                        className="pt-2 mt-2.5 border-t space-y-1 text-[9px] text-[#334155]"
                        style={{ borderColor: pal.border }}
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <div>Zarfı Teslim Alan İmza: __________</div>
                          <div>İdareye İade İmza: __________</div>
                        </div>
                        <div className="text-[8px] text-[#64748B]">
                          QR Takip: 1. Okutmada Gözetmene Teslim, 2. Okutmada İdareye İade otomatik işlenir.
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScaledPaperSheet>
            ))}
          </>
        )}

        {/* TEMPLATE 5: ÖĞRETMEN GÖREVLENDİRME VE TEBLİĞ-TEBELLÜĞ BELGESİ */}
        {template === 'assignment' && (
          <ScaledPaperSheet
            paperWidthPx={A4_PORTRAIT_W_PX}
            paperMinHeightPx={A4_PORTRAIT_H_PX}
            previewScale={previewScale}
          >
            <div>
              <OfficialDocHeader
                docSettings={docSettings}
                theme={docTheme}
                documentTitle="SINAV GÖZETMENLİK GÖREVLENDİRME VE TEBLİĞ LİSTESİ"
                subtitle={activeTerm.title}
                term={activeTerm}
                qrDataUrl={qrDataUrl}
              />

              <p className="text-[10.5px] leading-relaxed text-[#1E293B] mb-3">
                Okulumuz {activeTerm.title} kapsamında aşağıda tarih, saat ve sınav salonları
                belirtilen oturumlarda gözetmen öğretmen olarak görevlendirilmiş bulunmaktasınız.
                Sınav saatinden 15 dakika önce sınav evrak zarfını idareden imza/QR karşılığı teslim
                alarak görev salonunuzda hazır bulunmanız hususunda gereğini rica ederim.
              </p>

              <table className="w-full text-[9.5px] border-collapse">
                <thead>
                  <tr style={{ backgroundColor: pal.accent, color: '#FFFFFF' }}>
                    <th className="p-1.5 border text-left" style={{ borderColor: pal.border }}>
                      Gözetmen Öğretmen
                    </th>
                    <th className="p-1.5 border text-left" style={{ borderColor: pal.border }}>
                      Tarih & Saat
                    </th>
                    <th className="p-1.5 border text-left" style={{ borderColor: pal.border }}>
                      Sınav Dersi / Şube
                    </th>
                    <th className="p-1.5 border text-left" style={{ borderColor: pal.border }}>
                      Görev Salonu
                    </th>
                    <th className="p-1.5 border w-24 text-center" style={{ borderColor: pal.border }}>
                      Tebellüğ İmza
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {targetAssignmentTeachers.flatMap((teacher) =>
                    termSlots
                      .filter((s) => s.invigilatorIds.includes(teacher.id))
                      .map((s) => {
                        const c = panel.courses.find((x) => x.id === s.courseId);
                        const invRoomId =
                          s.invigilators?.find((iv) => iv.teacherId === teacher.id)?.roomId ||
                          s.roomIds[s.invigilatorIds.indexOf(teacher.id)];
                        const rm = panel.rooms.find((r) => r.id === invRoomId);
                        return (
                          <tr key={`${teacher.id}-${s.id}`}>
                            <td className="p-1.5 border font-bold" style={{ borderColor: pal.border }}>
                              {teacher.name}
                            </td>
                            <td className="p-1.5 border tabular-nums" style={{ borderColor: pal.border }}>
                              {formatTrShortDate(s.date)} • {s.time}
                            </td>
                            <td className="p-1.5 border" style={{ borderColor: pal.border }}>
                              {c?.name}
                            </td>
                            <td className="p-1.5 border" style={{ borderColor: pal.border }}>
                              {rm?.name || '—'}
                            </td>
                            <td className="p-1.5 border" style={{ borderColor: pal.border }} />
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>

            <OfficialDocFooter docSettings={docSettings} theme={docTheme} showRules={false} />
          </ScaledPaperSheet>
        )}
      </div>

      {/* KVKK EPHEMERAL STUDENT LIST MODAL */}
      <GlassModal
        open={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title="Kelebek & Kapı Listesi İçin Öğrenci Listesi (KVKK Uyumlu)"
        subtitle="Öğrenci verileri sunucuya KAYDEDİLMEZ; yalnızca tarayıcınızda anlık A4 baskı üretmek için kullanılır."
      >
        <div className="space-y-3.5">
          <label className="block border border-dashed border-[var(--border-strong)] rounded-2xl p-4 text-center cursor-pointer hover:bg-[var(--surface-hover)]">
            <Upload className="w-5 h-5 mx-auto text-[var(--text-secondary)] mb-1" />
            <span className="text-xs font-bold block">Excel (.xlsx) veya CSV Dosyası Seçin</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Sütun sırası: Şube | Öğrenci No | Ad Soyad
            </span>
            <input
              type="file"
              accept=".xlsx,.csv,.txt"
              className="hidden"
              onChange={(e) => handleStudentExcelFile(e.target.files?.[0])}
            />
          </label>

          <div>
            <label className={labelClass}>Veya e-Okul / Excel'den Kopyalayıp Yapıştırın</label>
            <textarea
              rows={6}
              value={studentPasteText}
              onChange={(e) => setStudentPasteText(e.target.value)}
              placeholder={'8-A\t104\tAhmet Yiğit\n8-A\t118\tZeynep Demir\n8-B\t205\tMehmet Kaya'}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="flex justify-end gap-2">
            <GlassButton variant="ghost" onClick={() => setStudentModalOpen(false)}>
              Vazgeç
            </GlassButton>
            <GlassButton variant="primary" onClick={() => applyStudentPaste(studentPasteText)}>
              Kelebek Listesine Uygula
            </GlassButton>
          </div>
        </div>
      </GlassModal>

      {/* DOCUMENT HEADER & SIGNATORY SETTINGS MODAL */}
      <GlassModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Resmi Evrak Başlığı, Kurallar ve İmza Yetkilileri"
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Üst Makam Başlığı</label>
              <input
                type="text"
                value={govTitle}
                onChange={(e) => setGovTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Okul Müdürlüğü Başlığı</label>
              <input
                type="text"
                value={schTitle}
                onChange={(e) => setSchTitle(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Sınav Kuralları Alt Notu</label>
            <textarea
              rows={3}
              value={rulesDraft}
              onChange={(e) => setRulesDraft(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <label className={labelClass}>İmza Bloğu Yetkilileri</label>
            {sigsDraft.map((sig, i) => (
              <div key={i} className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={sig.role}
                  onChange={(e) =>
                    setSigsDraft((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, role: e.target.value } : x))
                    )
                  }
                  placeholder="Görev (Örn: Uygundur)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={sig.name}
                  onChange={(e) =>
                    setSigsDraft((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x))
                    )
                  }
                  placeholder="Ad Soyad"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={sig.title}
                  onChange={(e) =>
                    setSigsDraft((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x))
                    )
                  }
                  placeholder="Ünvan"
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" onClick={() => setSettingsOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton
              variant="primary"
              onClick={async () => {
                await onSavePanel(
                  {
                    ...panel,
                    docSettings: {
                      ...docSettings,
                      governorateTitle: govTitle.trim(),
                      schoolTitle: schTitle.trim(),
                      defaultDocTheme: docTheme,
                      rulesText: rulesDraft,
                      signatories: sigsDraft,
                    },
                  },
                  'Resmi belge ve imza ayarları kaydedildi'
                );
                setSettingsOpen(false);
              }}
            >
              Kaydet
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
};
