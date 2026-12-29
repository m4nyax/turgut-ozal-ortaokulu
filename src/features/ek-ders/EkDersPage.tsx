import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, Clock, FileSpreadsheet, Pencil, Printer, RefreshCw, Sparkles, Users } from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  StatCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { EkDersBreakdownBar, TurkishMonthPicker } from '@/components/ui/VisualKit';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { EkDersTeacherRow } from '@/types';
import { hasPermission } from '@/utils/rbac';

function currentMonthIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .slice(0, 7);
}

export const EkDersPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, notify } = useApp();
  const [month, setMonth] = useState(() => currentMonthIso());
  const [rows, setRows] = useState<EkDersTeacherRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Manual adjustment modal
  const [editRow, setEditRow] = useState<EkDersTeacherRow | null>(null);
  const [adjExtra, setAdjExtra] = useState('0');
  const [adjDeduct, setAdjDeduct] = useState('0');
  const [adjNote, setAdjNote] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getEkDersReport(month);
      setRows(res.rows);
    } catch (err) {
      notify('Ek ders raporu alınamadı', err instanceof Error ? err.message : 'Hata oluştu', 'normal', 'warning');
    } finally {
      setLoading(false);
    }
  }, [month, notify]);

  useEffect(() => {
    void loadReport();
  }, [loadReport, state.revision]);

  if (!currentUser) return null;

  const canManage =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    hasPermission(currentUser, 'ek_ders_manage', state.rolePermissions);

  const totalHoursAll = rows.reduce((s, r) => s + r.totalPayableHours, 0);
  const totalGunduzAll = rows.reduce((s, r) => s + r.monthlyLessonExtra, 0);
  const totalNobetAll = rows.reduce((s, r) => s + r.dutyExtraHours, 0);
  const totalDykAll = rows.reduce((s, r) => s + r.dykExtraHours, 0);
  const totalSubAll = rows.reduce((s, r) => s + r.substitutionHours, 0);

  const exportKbsExcel = async () => {
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(`Ek Ders ${month}`);
      ws.addRow([
        'Öğretmen Adı Soyadı',
        'Branş / Görev',
        'Haftalık Ders',
        'Gündüz Ek Ders',
        'Nöbet Ek Ders',
        'DYK (%100 Artırımlı)',
        'İkame (Boş Ders)',
        'Sınav Görevi',
        'İzin Kesinti',
        'Manuel Ek',
        'Manuel Kesinti',
        'TOPLAM ÖDENECEK SAAT',
        'Açıklama',
      ]);
      rows.forEach((r) => {
        ws.addRow([
          r.teacherName,
          r.branch,
          r.weeklyLessonHours,
          r.monthlyLessonExtra,
          r.dutyExtraHours,
          r.dykExtraHours,
          r.substitutionHours,
          r.examDutyHours,
          r.approvedLeaveDeduction,
          r.manualExtraHours,
          r.manualDeductionHours,
          r.totalPayableHours,
          r.manualNote || '',
        ]);
      });
      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TurgutOzal_EkDers_KBS_${month}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      notify('KBS Excel Hazırlandı', `${month} aylık ek ders çizelgesi indirildi.`, 'normal', 'success');
    } catch {
      notify('Excel oluşturulamadı', 'Lütfen tekrar deneyin.', 'normal', 'danger');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Calculator className="w-5 h-5" />}
        title="Ek Ders & KBS Puantaj"
        subtitle="Ders programı, nöbet, DYK, boş ders ikamesi, sınav görevi ve onaylı izinler otomatik hesaplanır."
        actions={
          <>
            <TurkishMonthPicker value={month} onChange={setMonth} />
            <GlassButton size="sm" variant="secondary" onClick={loadReport} aria-label="Yenile">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Yenile
            </GlassButton>
            <GlassButton size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              Yazdır
            </GlassButton>
            <GlassButton size="sm" variant="primary" onClick={exportKbsExcel}>
              <FileSpreadsheet className="w-3.5 h-3.5" />
              KBS Excel
            </GlassButton>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Raporlanan Öğretmen"
          value={rows.length}
          hint="Aktif kadro puantajı"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Toplam Ödenecek Saat"
          value={totalHoursAll}
          hint="Tüm kalemler toplamı"
          icon={<Clock className="w-4 h-4" />}
          tone="accent"
        />
        <StatCard
          label="DYK (%100 Artırımlı)"
          value={`${totalDykAll} sa`}
          hint="Destekleme ve Yetiştirme"
          icon={<Sparkles className="w-4 h-4" />}
          tone="info"
        />
        <StatCard
          label="İkame (Boş Ders)"
          value={`${totalSubAll} sa`}
          hint="Nöbet & ikame telafisi"
          icon={<Calculator className="w-4 h-4" />}
          tone="success"
        />
      </div>

      {rows.length > 0 && (
        <GlassCard className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              Aylık Saat Dağılım Grafiği
            </h3>
            <span className="text-xs font-bold tabular-nums text-[var(--accent-ink)]">
              Toplam {totalHoursAll} Saat
            </span>
          </div>
          <EkDersBreakdownBar
            gunduz={totalGunduzAll}
            nobet={totalNobetAll}
            dyk={totalDykAll}
            ikame={totalSubAll}
          />
        </GlassCard>
      )}

      <GlassCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">Öğretmen Bazlı Puantaj Çizelgesi</h3>
          <span className="text-[11px] text-[var(--text-muted)]">{rows.length} kayıt</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            illustration="documents"
            title="Ek ders satırı bulunamadı"
            description="Personel ve ders programı verileri girildikçe aylık puantaj otomatik hesaplanır."
          />
        ) : (
          <>
            {/* Mobile Zero-Horizontal-Scroll Card View (< md) */}
            <div className="space-y-2.5 md:hidden">
              {rows.map((r) => (
                <div
                  key={`mob-${r.teacherId}`}
                  className="p-3.5 rounded-2xl glass-pill border border-[var(--border-glass)] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold truncate">{r.teacherName}</p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">{r.branch}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <GlassBadge variant="lime">{r.totalPayableHours} Saat</GlassBadge>
                      {canManage && (
                        <button
                          type="button"
                          aria-label="Manuel Düzeltme"
                          onClick={() => {
                            setEditRow(r);
                            setAdjExtra(String(r.manualExtraHours));
                            setAdjDeduct(String(r.manualDeductionHours));
                            setAdjNote(r.manualNote || '');
                          }}
                          className="w-8 h-8 rounded-xl glass-pill inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                    <div className="p-1.5 rounded-xl bg-[var(--bg-secondary)]/70">
                      <span className="block text-[var(--text-muted)]">Gündüz</span>
                      <strong className="text-xs tabular-nums">{r.monthlyLessonExtra}</strong>
                    </div>
                    <div className="p-1.5 rounded-xl bg-[var(--bg-secondary)]/70">
                      <span className="block text-[var(--text-muted)]">Nöbet</span>
                      <strong className="text-xs tabular-nums">{r.dutyExtraHours}</strong>
                    </div>
                    <div className="p-1.5 rounded-xl bg-[var(--bg-secondary)]/70">
                      <span className="block text-[var(--text-muted)]">DYK</span>
                      <strong className="text-xs tabular-nums text-[var(--semantic-info)]">{r.dykExtraHours}</strong>
                    </div>
                    <div className="p-1.5 rounded-xl bg-[var(--bg-secondary)]/70">
                      <span className="block text-[var(--text-muted)]">İkame</span>
                      <strong className="text-xs tabular-nums text-[var(--semantic-success)]">{r.substitutionHours}</strong>
                    </div>
                  </div>
                  {(r.approvedLeaveDeduction > 0 || r.manualNote) && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {r.approvedLeaveDeduction > 0 && (
                        <span className="text-[var(--semantic-danger)] font-semibold mr-2">
                          İzin Kesintisi: -{r.approvedLeaveDeduction} sa
                        </span>
                      )}
                      {r.manualNote}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Full Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-glass)] text-left text-[var(--text-secondary)]">
                    <th className="py-2 pr-3">Öğretmen</th>
                    <th className="py-2 px-2 text-center">Haft. Ders</th>
                    <th className="py-2 px-2 text-center">Gündüz</th>
                    <th className="py-2 px-2 text-center">Nöbet</th>
                    <th className="py-2 px-2 text-center">DYK</th>
                    <th className="py-2 px-2 text-center">İkame</th>
                    <th className="py-2 px-2 text-center">Sınav</th>
                    <th className="py-2 px-2 text-center">Kesinti</th>
                    <th className="py-2 px-2 text-center">Manuel</th>
                    <th className="py-2 px-2 text-right">TOPLAM</th>
                    {canManage && <th className="py-2 pl-2 text-right no-print">Düzenle</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-glass)]">
                  {rows.map((r) => (
                    <tr key={r.teacherId} className="hover:bg-[var(--surface-hover)]">
                      <td className="py-2.5 pr-3">
                        <p className="font-bold whitespace-nowrap">{r.teacherName}</p>
                        <p className="text-[10px] text-[var(--text-muted)] truncate max-w-[180px]">
                          {r.branch}
                          {r.manualNote ? ` • ${r.manualNote}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums">{r.weeklyLessonHours}</td>
                      <td className="py-2.5 px-2 text-center tabular-nums">{r.monthlyLessonExtra}</td>
                      <td className="py-2.5 px-2 text-center tabular-nums">{r.dutyExtraHours}</td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-[var(--semantic-info)] font-semibold">
                        {r.dykExtraHours}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-[var(--semantic-success)] font-semibold">
                        {r.substitutionHours}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums">{r.examDutyHours}</td>
                      <td className="py-2.5 px-2 text-center tabular-nums text-[var(--semantic-danger)]">
                        {r.approvedLeaveDeduction > 0 ? `-${r.approvedLeaveDeduction}` : '0'}
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums">
                        {r.manualExtraHours > 0 ? `+${r.manualExtraHours}` : ''}
                        {r.manualDeductionHours > 0 ? ` -${r.manualDeductionHours}` : ''}
                        {r.manualExtraHours === 0 && r.manualDeductionHours === 0 ? '—' : ''}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <GlassBadge variant="lime">{r.totalPayableHours} Saat</GlassBadge>
                      </td>
                      {canManage && (
                        <td className="py-2.5 pl-2 text-right no-print">
                          <button
                            type="button"
                            onClick={() => {
                              setEditRow(r);
                              setAdjExtra(String(r.manualExtraHours));
                              setAdjDeduct(String(r.manualDeductionHours));
                              setAdjNote(r.manualNote || '');
                            }}
                            className="w-8 h-8 rounded-xl glass-pill inline-flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </GlassCard>

      <GlassModal
        open={Boolean(editRow)}
        onClose={() => setEditRow(null)}
        title="Ek Ders Manuel Düzeltme"
        subtitle={editRow ? `${editRow.teacherName} • ${month}` : ''}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editRow) return;
            await runEcosystemAction(
              () =>
                apiClient.saveEkDersAdjustment({
                  month,
                  teacherId: editRow.teacherId,
                  extraHours: Number(adjExtra) || 0,
                  deductionHours: Number(adjDeduct) || 0,
                  note: adjNote.trim() || undefined,
                }),
              { title: 'Ek Ders Düzeltmesi Kaydedildi' }
            );
            setEditRow(null);
            void loadReport();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>İlave Saat (+)</label>
              <input type="number" min={0} value={adjExtra} onChange={(e) => setAdjExtra(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Kesinti Saat (-)</label>
              <input type="number" min={0} value={adjDeduct} onChange={(e) => setAdjDeduct(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>KBS / Açıklama Notu</label>
            <input
              value={adjNote}
              onChange={(e) => setAdjNote(e.target.value)}
              placeholder="Örn: Destek Eğitim Odası / Rapor kesintisi"
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setEditRow(null)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
