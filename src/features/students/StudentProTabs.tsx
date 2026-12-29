import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  FileWarning,
  HeartPulse,
  PhoneCall,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { AbsenceLetterRecord, StudentRecord } from '@/types';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

function todayTr(): string {
  return new Date().toLocaleDateString('tr-TR');
}

// ============================================================================
// #1: 5 / 10 / 15 GÜN DEVAMSIZLIK UYARI MEKTUBU & VELİ TEBLİGAT TAKİBİ
// ============================================================================
export const AbsenceWarningLettersTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction, notify, confirmAction } = useApp();
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [thresholdDays, setThresholdDays] = useState<5 | 10 | 15>(5);
  const [deliveryMethod, setDeliveryMethod] =
    useState<AbsenceLetterRecord['deliveryMethod']>('Elden');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const isManager = currentUser?.role === 'principal' || currentUser?.role === 'admin';

  // Compute unique absent dates per student from attendanceRecords
  const studentAbsenceDays = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const rec of state.attendanceRecords || []) {
      for (const sid of rec.absentStudentIds || []) {
        if (!map.has(sid)) map.set(sid, new Set());
        map.get(sid)!.add(rec.date);
      }
    }
    const counts = new Map<string, number>();
    map.forEach((dates, sid) => counts.set(sid, dates.size));
    return counts;
  }, [state.attendanceRecords]);

  const atRiskStudents = useMemo(() => {
    return (state.students || [])
      .map((s) => ({
        student: s,
        absentDays: studentAbsenceDays.get(s.id) || 0,
      }))
      .filter((x) => x.absentDays >= 5)
      .sort((a, b) => b.absentDays - a.absentDays);
  }, [state.students, studentAbsenceDays]);

  const handlePrintLetter = (
    studentName: string,
    className: string,
    studentNo: string,
    days: number,
    threshold: 5 | 10 | 15
  ) => {
    const principal =
      state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';
    printOfficialSchoolDocument({
      kind: 'gorevlendirme_yazisi',
      title: `${threshold}. GÜN DEVAMSIZLIK UYARI MEKTUBU`,
      dateTr: todayTr(),
      subjectText: `${threshold}. Gün Devamsızlık Bilgilendirme ve Veli Tebligatı`,
      personName: `${studentName} (No: ${studentNo})`,
      personClassOrTitle: `${className} Şubesi Öğrencisi`,
      principalName: principal,
      bodyText: `Sayın Veli;\n\nOkulumuz ${className} sınıfı ${studentNo} numaralı öğrencisi ${studentName}'in ${todayTr()} tarihi itibarıyla özürsüz/toplam devamsızlığı ${days} güne ulaşmıştır.\n\nMillî Eğitim Bakanlığı Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği gereğince, öğrencimizin devamsızlığının ${threshold} günü aşması nedeniyle tarafınıza resmî bilgilendirme yapılması zorunludur. Öğrencimizin eğitim-öğretim sürecinden geri kalmaması ve sınıf geçme/ŞÖK değerlendirmelerinde mağduriyet yaşamaması için okulumuz idaresi ve rehberlik servisiyle ivedilikle iletişime geçmenizi rica ederiz.\n\nİşbu tebligat tarafınıza bilgi ve gereği için gönderilmiştir.`,
    });
  };

  const handleCopyWhatsApp = async (
    studentName: string,
    className: string,
    days: number,
    threshold: 5 | 10 | 15
  ) => {
    const text = `Sayın Velimiz, Pursaklar Turgut Özal Ortaokulu ${className} şubesi öğrencisi ${studentName}'in devamsızlığı ${days} güne (${threshold}. gün uyarı sınırı) ulaşmıştır. Resmî bilgilendirme mektubunu teslim almak ve görüşmek üzere okul idaremize bekliyoruz. (Tel: 0312 328 54 54)`;
    try {
      await navigator.clipboard.writeText(text);
      notify('Veli Mesajı Kopyalandı', 'WhatsApp veya SMS ile paylaşabilirsiniz.', 'normal', 'success');
    } catch {
      notify('Kopyalanamadı', text, 'normal', 'info');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setBusy(true);
    try {
      const days = studentAbsenceDays.get(selectedStudentId) || thresholdDays;
      await runEcosystemAction(
        () =>
          apiClient.createAbsenceLetter({
            studentId: selectedStudentId,
            thresholdDays,
            absentDaysAtIssue: Math.max(days, thresholdDays),
            deliveryMethod,
            note: note.trim() || undefined,
          }),
        {
          title: 'Devamsızlık Uyarı Mektubu Oluşturuldu',
          description: 'A4 resmî mektup yazdırılabilir ve teslimat durumu takip edilebilir.',
        }
      );
      setNote('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Automatic Threshold Alerts */}
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-500" />
              5 / 10 / 15 Gün Devamsızlık Eşiği Takibi (MEB Yönetmeliği)
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Günlük ders yoklamalarından otomatik hesaplanır. Eşiği aşan öğrenciler için tek tıkla A4 Resmî Uyarı Mektubu üretilir.
            </p>
          </div>
          <GlassBadge variant={atRiskStudents.length > 0 ? 'warning' : 'success'}>
            {atRiskStudents.length} Riskli Öğrenci
          </GlassBadge>
        </div>

        {atRiskStudents.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {atRiskStudents.map(({ student, absentDays }) => {
              const threshold: 5 | 10 | 15 = absentDays >= 15 ? 15 : absentDays >= 10 ? 10 : 5;
              const alreadyIssued = state.absenceLetters.some(
                (l) => l.studentId === student.id && l.thresholdDays === threshold
              );
              return (
                <div
                  key={student.id}
                  className="p-3 rounded-2xl border border-amber-500/35 bg-amber-500/8 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">
                      {student.fullName}{' '}
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        ({student.className} • #{student.studentNo})
                      </span>
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <GlassBadge variant={threshold === 15 ? 'danger' : 'warning'}>
                        {absentDays} Gün Devamsız ({threshold}. Gün Eşiği)
                      </GlassBadge>
                      {alreadyIssued && <GlassBadge variant="success">Mektup Kayıtlı</GlassBadge>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        runEcosystemAction(
                          () =>
                            apiClient.createAbsenceLetter({
                              studentId: student.id,
                              thresholdDays: threshold,
                              absentDaysAtIssue: absentDays,
                              deliveryMethod: 'Elden',
                            }),
                          { title: `${threshold}. Gün Mektubu Kaydedildi` }
                        )
                      }
                    >
                      Mektup Aç
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        handlePrintLetter(
                          student.fullName,
                          student.className,
                          student.studentNo,
                          absentDays,
                          threshold
                        )
                      }
                      title="A4 Yazdır"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Manual Letter Creation Form */}
      <GlassCard>
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className={labelClass}>Öğrenci Seçin</label>
            <select
              required
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className={inputClass}
            >
              <option value="">Öğrenci seçin...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • #{s.studentNo} {s.fullName} ({studentAbsenceDays.get(s.id) || 0} gün)
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Uyarı Eşiği</label>
            <select
              value={thresholdDays}
              onChange={(e) => setThresholdDays(Number(e.target.value) as 5 | 10 | 15)}
              className={inputClass}
            >
              <option value={5}>5. Gün Mektubu</option>
              <option value={10}>10. Gün Mektubu</option>
              <option value={15}>15. Gün Mektubu</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Gönderim Yöntemi</label>
            <select
              value={deliveryMethod}
              onChange={(e) =>
                setDeliveryMethod(e.target.value as AbsenceLetterRecord['deliveryMethod'])
              }
              className={inputClass}
            >
              <option value="Elden">Elden Teslim</option>
              <option value="Posta / İadeli Taahhütlü">Posta / İadeli Taahhütlü</option>
              <option value="WhatsApp / SMS + İmza">WhatsApp / SMS + İmza</option>
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Veli görüşme notu..."
              className={inputClass}
            />
            <GlassButton type="submit" variant="primary" disabled={busy || !selectedStudentId}>
              Kaydet
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* Issued Letters Ledger */}
      <GlassCard className="space-y-3">
        <h3 className="text-sm font-extrabold">
          Kesilen Devamsızlık Mektupları ({state.absenceLetters.length})
        </h3>
        {state.absenceLetters.length === 0 ? (
          <EmptyState
            icon={<FileWarning className="w-7 h-7" />}
            title="Henüz devamsızlık uyarı mektubu yok"
            description="5, 10 veya 15 gün devamsızlığa ulaşan öğrenciler için yukarıdan resmî mektup oluşturup A4 çıktısını alabilirsiniz."
          />
        ) : (
          <div className="space-y-2">
            {state.absenceLetters.map((letter) => (
              <div
                key={letter.id}
                className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant={letter.thresholdDays === 15 ? 'danger' : 'warning'}>
                      {letter.thresholdDays}. Gün ({letter.absentDaysAtIssue} gün)
                    </GlassBadge>
                    <p className="text-xs font-extrabold">{letter.studentName}</p>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {letter.className} • #{letter.studentNo}
                    </span>
                    <GlassBadge
                      variant={
                        letter.status === 'İmzalı Teslim Alındı'
                          ? 'success'
                          : letter.status === 'Veliye Gönderildi'
                          ? 'info'
                          : 'default'
                      }
                    >
                      {letter.status}
                    </GlassBadge>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    Yöntem: {letter.deliveryMethod || 'Elden'} • Düzenleyen: {letter.issuedByName}
                    {letter.note ? ` • Not: ${letter.note}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {letter.status === 'Hazırlandı' && (
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        runEcosystemAction(
                          () => apiClient.updateAbsenceLetter(letter.id, { status: 'Veliye Gönderildi' }),
                          { title: 'Veliye Gönderildi İşaretlendi' }
                        )
                      }
                    >
                      Gönderildi
                    </GlassButton>
                  )}
                  {letter.status !== 'İmzalı Teslim Alındı' && (
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        runEcosystemAction(
                          () =>
                            apiClient.updateAbsenceLetter(letter.id, {
                              status: 'İmzalı Teslim Alındı',
                            }),
                          { title: 'İmzalı Teslim Alındı' }
                        )
                      }
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      İmza Alındı
                    </GlassButton>
                  )}
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      handlePrintLetter(
                        letter.studentName,
                        letter.className,
                        letter.studentNo,
                        letter.absentDaysAtIssue,
                        letter.thresholdDays
                      )
                    }
                    title="A4 Resmî Mektup Yazdır"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      handleCopyWhatsApp(
                        letter.studentName,
                        letter.className,
                        letter.absentDaysAtIssue,
                        letter.thresholdDays
                      )
                    }
                    title="WhatsApp Metni Kopyala"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </GlassButton>
                  {isManager && (
                    <GlassButton
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'Mektup Kaydını Sil',
                          message: `${letter.studentName} kaydı silinsin mi?`,
                          danger: true,
                        });
                        if (ok) {
                          await runEcosystemAction(() => apiClient.deleteAbsenceLetter(letter.id), {
                            title: 'Kayıt Silindi',
                          });
                        }
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};

// ============================================================================
// #6 KRONİK HASTALIK / ALERJİ KIRMIZI BAYRAK & #12 KVKK GÖRSEL AÇIK RIZA
// ============================================================================
export const HealthAndKvkkTab: React.FC<{ selectedClass: string }> = ({ selectedClass }) => {
  const { state, runEcosystemAction } = useApp();
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [condition, setCondition] = useState('');
  const [actionPlan, setActionPlan] = useState('');
  const [allowHealthPhone, setAllowHealthPhone] = useState(false);
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [mediaConsent, setMediaConsent] = useState<'approved' | 'denied' | 'pending'>('pending');
  const [saving, setSaving] = useState(false);

  const visibleStudents = useMemo(() => {
    return (state.students || [])
      .filter((s) => selectedClass === 'all' || s.className === selectedClass)
      .sort((a, b) => {
        const aFlag = a.healthAlert ? 0 : 1;
        const bFlag = b.healthAlert ? 0 : 1;
        if (aFlag !== bFlag) return aFlag - bFlag;
        return a.className.localeCompare(b.className, 'tr-TR', { numeric: true });
      });
  }, [state.students, selectedClass]);

  const healthFlagCount = visibleStudents.filter((s) => Boolean(s.healthAlert?.condition)).length;
  const approvedMediaCount = visibleStudents.filter((s) => s.mediaConsent === 'approved').length;
  const deniedMediaCount = visibleStudents.filter((s) => s.mediaConsent === 'denied').length;

  const openEditor = (stu: StudentRecord) => {
    setEditingStudent(stu);
    setCondition(stu.healthAlert?.condition || '');
    setActionPlan(stu.healthAlert?.actionPlan || '');
    setAllowHealthPhone(Boolean(stu.healthAlert?.allowHealthPhone));
    setEmergencyPhone(stu.healthAlert?.emergencyPhone || '');
    setMediaConsent(stu.mediaConsent || 'pending');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSaving(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.updateStudentHealthConsent(editingStudent.id, {
            healthAlert: condition.trim()
              ? {
                  condition: condition.trim(),
                  actionPlan: actionPlan.trim() || 'Öğretmen ve revir bilgilendirilmeli, veliye ulaşılmalı.',
                  allowHealthPhone,
                  emergencyPhone: emergencyPhone.trim() || undefined,
                }
              : null,
            mediaConsent,
          }),
        { title: 'Sağlık Bayrağı ve KVKK İzni Güncellendi' }
      );
      setEditingStudent(null);
    } finally {
      setSaving(false);
    }
  };

  const printKvkkForm = (stu?: StudentRecord) => {
    const principal =
      state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';
    printOfficialSchoolDocument({
      kind: 'veli_gezi_izni',
      title: '6698 SAYILI KVKK FOTOĞRAF VE VİDEO AÇIK RIZA ONAM FORMU',
      dateTr: todayTr(),
      subjectText: 'KVKK Görsel / İşitsel Paylaşım Açık Rıza Beyanı',
      personName: stu ? stu.fullName : '........................................',
      personClassOrTitle: stu ? stu.className : '........',
      principalName: principal,
      bodyText: `6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; öğrencimin okul içi eğitsel etkinlik, tören, TÜBİTAK/eTwinning projeleri ve sportif faaliyetler sırasında çekilen fotoğraf/videolarının yalnızca Pursaklar Turgut Özal Ortaokulu resmî web sitesi, okul panosu ve resmî tanıtım materyallerinde paylaşılmasına:\n\n[  ] AÇIK RIZA VERİYORUM (ONAYLIYORUM)\n[  ] AÇIK RIZA VERMİYORUM (FOTOĞRAF/VİDEO PAYLAŞILMASIN)\n\nTercihimi özgür irademle beyan ederim.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">Kronik Sağlık Bayrağı</p>
          <p className="text-2xl font-extrabold text-[#FF3B30] mt-1">{healthFlagCount}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Yoklamada anlık uyarı</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">KVKK Görsel Onaylı</p>
          <p className="text-2xl font-extrabold text-emerald-500 mt-1">{approvedMediaCount}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Fotoğraf/Video izni var</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-[var(--text-secondary)]">KVKK Paylaşım Yasaklı</p>
          <p className="text-2xl font-extrabold text-amber-500 mt-1">{deniedMediaCount}</p>
          <p className="text-[11px] text-[var(--text-muted)]">Kareye alınmamalı</p>
        </GlassCard>
        <GlassCard className="flex flex-col justify-between">
          <p className="text-xs text-[var(--text-secondary)]">Boş KVKK Onam Formu</p>
          <GlassButton size="sm" variant="secondary" className="mt-2 w-full" onClick={() => printKvkkForm()}>
            <Printer className="w-3.5 h-3.5" />
            A4 Onam Formu Yazdır
          </GlassButton>
        </GlassCard>
      </div>

      <GlassCard className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[#FF3B30]" />
              Öğrenci Sağlık Uyarıları & KVKK Görsel İzin Durumu
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Sağlık bayrağı eklenen öğrenciler yoklama ekranında kırmızı acil eylem rozetiyle görünür.
            </p>
          </div>
        </div>

        {visibleStudents.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="w-7 h-7" />}
            title="Gösterilecek öğrenci yok"
            description="Sınıf Listeleri sekmesinden öğrenci eklediğinizde burada sağlık ve KVKK durumlarını yönetebilirsiniz."
          />
        ) : (
          <div className="space-y-2">
            {visibleStudents.map((stu) => (
              <div
                key={stu.id}
                className={`p-3 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-2.5 ${
                  stu.healthAlert
                    ? 'border-[#FF3B30]/40 bg-[#FF3B30]/8'
                    : 'glass-pill border-[var(--border-glass)]'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                      {stu.className} • #{stu.studentNo}
                    </span>
                    <p className="text-xs font-extrabold">{stu.fullName}</p>
                    {stu.healthAlert && (
                      <GlassBadge variant="danger">
                        <HeartPulse className="w-3 h-3" />
                        {stu.healthAlert.condition}
                      </GlassBadge>
                    )}
                    {stu.healthAlert?.allowHealthPhone && (
                      <GlassBadge variant="info">Sağlık Telefon İzni</GlassBadge>
                    )}
                    {stu.mediaConsent === 'approved' ? (
                      <GlassBadge variant="success">
                        <Camera className="w-3 h-3" /> KVKK Onaylı
                      </GlassBadge>
                    ) : stu.mediaConsent === 'denied' ? (
                      <GlassBadge variant="warning">
                        <ShieldAlert className="w-3 h-3" /> Fotoğraf İzni YOK
                      </GlassBadge>
                    ) : (
                      <GlassBadge variant="default">KVKK Bekliyor</GlassBadge>
                    )}
                  </div>
                  {stu.healthAlert && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      <strong>Acil Müdahale:</strong> {stu.healthAlert.actionPlan}
                      {stu.healthAlert.emergencyPhone ? ` • Acil Tel: ${stu.healthAlert.emergencyPhone}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <GlassButton
                    size="sm"
                    variant={stu.mediaConsent === 'approved' ? 'primary' : 'outline'}
                    onClick={() =>
                      runEcosystemAction(
                        () =>
                          apiClient.updateStudentHealthConsent(stu.id, {
                            mediaConsent: stu.mediaConsent === 'approved' ? 'denied' : 'approved',
                          }),
                        { title: 'KVKK Görsel İzni Güncellendi' }
                      )
                    }
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {stu.mediaConsent === 'approved' ? 'İzni Kaldır' : 'KVKK Onayla'}
                  </GlassButton>
                  <GlassButton size="sm" variant="secondary" onClick={() => openEditor(stu)}>
                    <HeartPulse className="w-3.5 h-3.5" />
                    Sağlık / Detay
                  </GlassButton>
                  <GlassButton size="sm" variant="outline" onClick={() => printKvkkForm(stu)} title="Öğrenciye Özel KVKK Formu">
                    <Printer className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <GlassModal
        open={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        title={editingStudent ? `${editingStudent.fullName} — Sağlık & KVKK` : ''}
        subtitle="Kronik hastalık / alerji uyarısı tüm ders öğretmenlerinin yoklama ekranında kırmızı rozet olarak görünür."
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className={labelClass}>Kronik Durum / Alerji (Boş bırakılırsa uyarı kaldırılır)</label>
            <input
              type="text"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              placeholder="Örn. Tip-1 Diyabet, Astım, Fıstık Alerjisi, Epilepsi..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Acil Müdahale Planı</label>
            <textarea
              rows={3}
              value={actionPlan}
              onChange={(e) => setActionPlan(e.target.value)}
              placeholder="Örn. Hipoglisemi belirtisinde meyve suyu verin, çantadaki glukagon kalemini revire ulaştırın ve veliyi arayın."
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Acil Durum Veli Telefonu</label>
              <div className="relative">
                <PhoneCall className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="05XX XXX XX XX"
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>KVKK Fotoğraf / Video İzni</label>
              <select
                value={mediaConsent}
                onChange={(e) =>
                  setMediaConsent(e.target.value as 'approved' | 'denied' | 'pending')
                }
                className={inputClass}
              >
                <option value="pending">Belirtilmedi (Bekliyor)</option>
                <option value="approved">Açık Rıza Onaylı</option>
                <option value="denied">İzin Verilmedi (Paylaşılmasın)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-2xl glass-pill cursor-pointer">
            <input
              type="checkbox"
              checked={allowHealthPhone}
              onChange={(e) => setAllowHealthPhone(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent-color)]"
            />
            <span className="text-xs font-semibold">
              Sağlık İstisnası (Şeker sensörü / acil takip için telefon taşıyabilir)
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setEditingStudent(null)}>
              Vazgeç
            </GlassButton>
            <GlassButton type="submit" variant="primary" disabled={saving}>
              <AlertTriangle className="w-3.5 h-3.5" />
              Kaydet
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
