import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Monitor,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  PageHeader,
  SegmentedRail,
  StatCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import {
  InspectionCheckItem,
  InventoryAssetRecord,
  IsgAssetRecord,
  MonthlyInspectionRecord,
  TextbookStockRecord,
} from '@/types';
import { getTurkeyTodayIso } from '@/utils/format';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

const KANTIN_EK1_TEMPLATE: string[] = [
  'Kantin çalışanlarının hijyen eğitimi ve portör / sağlık belgeleri güncel mi?',
  'Çalışanlar temiz iş önlüğü, bone ve eldiven kullanıyor mu?',
  'MEB Okul Kantinlerinde Satılacak Gıdalar (Okul Gıdası) genelgesine uygun ürün satılıyor mu?',
  'Enerji içeceği, gazlı içecek, cips ve kızartma gibi yasaklı ürünler bulunmuyor mu?',
  'Son kullanma tarihi (SKT) geçmiş herhangi bir ürün yok mu?',
  'Buzdolabı ve derin dondurucu sıcaklıkları (+4°C / -18°C) uygun ve kayıtlı mı?',
  'Fiyat tarifesi öğrencilerin görebileceği yerde güncel ve onaylı olarak asılı mı?',
  'Kantin tezgah, zemin, lavabo ve çöp kovaları (kapaklı/pedallı) temiz mi?',
  'Gıda ve temizlik maddeleri ayrı dolaplarda/bölümlerde saklanıyor mu?',
  'Kantin ruhsatı, vergi levhası ve kira sözleşmesi panoda mevcut mu?',
  'El yıkama lavabosunda sıvı sabun ve kağıt havlu bulunuyor mu?',
  'Yangın söndürme tüpü dolu, güncel ve erişilebilir konumda mı?',
  'Açıkta ambalajsız gıda satışı engellenmiş mi?',
  'Haşere/kemirgen kontrolü ve ilaçlama kaydı güncel mi?',
  'Öğrenci sağlığına aykırı veya bozuk ambalajlı ürün bulunmuyor mu?',
];

const SERVIS_EK6_TEMPLATE: string[] = [
  'Araçta "OKUL TAŞITI" yazısı ve DUR lambası çalışır durumda mı?',
  'Tüm koltuklarda çalışır durumda emniyet kemeri bulunuyor mu?',
  'Araç içi kamera kayıt sistemi (en az 30 gün kayıt) çalışıyor mu?',
  'Her koltukta öğrenci oturma sensörü ve sesli uyarı aktif mi?',
  'Rehber personel (hostes) araçta bulunuyor ve yaka kartı/belgesi var mı?',
  'Sürücünün SRC, psikoteknik ve adli sicil belgeleri okul idaresinde güncel mi?',
  'Özel İzin Belgesi (Belediye / UKOME güzergah izni) geçerli mi?',
  'Araç muayenesi ve zorunlu trafik/ferdi kaza koltuk sigortaları güncel mi?',
  'Yangın söndürme tüpü ve ilk yardım çantası eksiksiz ve güncel mi?',
  'Camlar öğrencilerin açamayacağı güvenlik kilidine (sabit cam/sınırlayıcı) sahip mi?',
  'Kapılar sürücü kontrollü otomatik açılır-kapanır ve ikaz sistemli mi?',
  'Araç içi temizlik, havalandırma ve ısıtma/soğutma sistemi sorunsuz mu?',
  'Öğrenci listesi (isim, şube, veli telefonu) rehber personelde mevcut mu?',
  'İniş-binişlerde okul bahçesi trafik ve güvenlik kurallarına uyuluyor mu?',
  'Araç kapasitesi üzerinde ayakta öğrenci taşınmıyor mu?',
];

function buildChecklist(labels: string[]): InspectionCheckItem[] {
  return labels.map((label, idx) => ({
    id: `chk-${idx + 1}`,
    label,
    passed: true,
  }));
}

function daysUntil(dateIso: string): number {
  const target = new Date(`${dateIso}T00:00:00`);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

export const CompliancePage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [tab, setTab] = useState<'inspections' | 'inventory' | 'textbooks'>('inspections');

  // --- #2 Inspection form state ---
  const [inspKind, setInspKind] = useState<MonthlyInspectionRecord['kind']>('kantin_ek1');
  const [inspTarget, setInspTarget] = useState('Okul Kantini');
  const [inspMembers, setInspMembers] = useState('Müdür Yardımcısı, Nöbetçi Öğretmen, Okul Aile Birliği Temsilcisi');
  const [inspNote, setInspNote] = useState('');
  const [inspItems, setInspItems] = useState<InspectionCheckItem[]>(() =>
    buildChecklist(KANTIN_EK1_TEMPLATE)
  );
  const [busyInsp, setBusyInsp] = useState(false);

  // --- #2 İSG Asset form state ---
  const [isgKind, setIsgKind] = useState<IsgAssetRecord['kind']>('Yangın Tüpü');
  const [isgName, setIsgName] = useState('');
  const [isgLoc, setIsgLoc] = useState('Zemin Kat Koridor');
  const [isgDue, setIsgDue] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  // --- #7 Inventory form state ---
  const [invCode, setInvCode] = useState('');
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState<InventoryAssetRecord['category']>('Etkileşimli Tahta');
  const [invLoc, setInvLoc] = useState('8-A Dersliği');
  const [invSerial, setInvSerial] = useState('');
  const [invAssigned, setInvAssigned] = useState('');

  // --- #8 Textbook form state ---
  const [tbGrade, setTbGrade] = useState<TextbookStockRecord['grade']>('5. Sınıf');
  const [tbSubject, setTbSubject] = useState('Matematik');
  const [tbNeeded, setTbNeeded] = useState('120');
  const [tbReceived, setTbReceived] = useState('120');
  const [tbDistributed, setTbDistributed] = useState('115');

  const isManager = currentUser?.role === 'principal' || currentUser?.role === 'admin';
  const isAcademic = isManager || currentUser?.role === 'teacher';
  const principalName =
    state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';

  const switchInspectionKind = (next: MonthlyInspectionRecord['kind']) => {
    setInspKind(next);
    setInspTarget(next === 'kantin_ek1' ? 'Okul Kantini' : '06 C 0000 Okul Servisi');
    setInspItems(buildChecklist(next === 'kantin_ek1' ? KANTIN_EK1_TEMPLATE : SERVIS_EK6_TEMPLATE));
  };

  const expiringIsgCount = useMemo(
    () => state.isgAssets.filter((a) => daysUntil(a.nextDueDate) <= 30 || a.status !== 'Uygun').length,
    [state.isgAssets]
  );
  const faultyInventoryCount = useMemo(
    () => state.inventoryItems.filter((i) => i.condition === 'Arızalı' || i.condition === 'Serviste').length,
    [state.inventoryItems]
  );
  const textbookDeficitTotal = useMemo(
    () =>
      state.textbookStocks.reduce(
        (sum, t) => sum + Math.max(0, t.neededCount - t.receivedCount),
        0
      ),
    [state.textbookStocks]
  );

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspTarget.trim()) return;
    setBusyInsp(true);
    try {
      const failedCount = inspItems.filter((i) => !i.passed).length;
      const overallResult: MonthlyInspectionRecord['overallResult'] =
        failedCount === 0 ? 'Uygun' : failedCount <= 2 ? 'Eksik Var / Süre Verildi' : 'Uygun Değil';
      await runEcosystemAction(
        () =>
          apiClient.createInspection({
            kind: inspKind,
            month: getTurkeyTodayIso().slice(0, 7),
            date: getTurkeyTodayIso(),
            targetName: inspTarget.trim(),
            commissionMembers: inspMembers.trim(),
            items: inspItems,
            overallResult,
            summaryNote: inspNote.trim() || undefined,
          }),
        { title: 'Aylık Denetim Tutanağı Kaydedildi' }
      );
      setInspNote('');
    } finally {
      setBusyInsp(false);
    }
  };

  const printInspection = (rec: MonthlyInspectionRecord) => {
    printOfficialSchoolDocument({
      kind: 'denetim_tutanagi',
      title:
        rec.kind === 'kantin_ek1'
          ? 'OKUL KANTİNİ AYLIK DENETİM TUTANAĞI (EK-1)'
          : 'OKUL SERVİS ARACI DENETİM TUTANAĞI (EK-6)',
      dateTr: rec.date.split('-').reverse().join('.'),
      subjectText: `${rec.targetName} — Sonuç: ${rec.overallResult}`,
      bodyText: `Komisyon Üyeleri: ${rec.commissionMembers}\nGenel Değerlendirme: ${rec.overallResult}${
        rec.summaryNote ? `\nKomisyon Notu: ${rec.summaryNote}` : ''
      }`,
      tableHeaders: ['No', 'Denetim Kriteri', 'Durum', 'Açıklama'],
      tableRows: rec.items.map((it, idx) => [
        String(idx + 1),
        it.label,
        it.passed ? 'UYGUN ✓' : 'EKSİK ✗',
        it.note || '-',
      ]),
      principalName,
    });
  };

  const printInventoryZimmet = () => {
    printOfficialSchoolDocument({
      kind: 'denetim_tutanagi',
      title: 'TAŞINIR / DEMİRBAŞ VE ETKİLEŞİMLİ TAHTA ZİMMET LİSTESİ',
      dateTr: new Date().toLocaleDateString('tr-TR'),
      subjectText: `Turgut Özal Ortaokulu Güncel Demirbaş Envanteri (${state.inventoryItems.length} Kalem)`,
      bodyText:
        'Aşağıda dökümü verilen taşınır demirbaşlar ve Fatih Projesi etkileşimli tahtalar ilgili mahallerde zimmet sorumlularına sağlam/kayıtlı durumuyla teslim edilmiştir.',
      tableHeaders: ['TİF / QR Kodu', 'Demirbaş Adı', 'Kategori', 'Mahal / Sınıf', 'Sorumlu', 'Durum'],
      tableRows: state.inventoryItems.map((it) => [
        it.code,
        it.name,
        it.category,
        it.location,
        it.assignedToName,
        it.condition,
      ]),
      principalName,
    });
  };

  const printTextbookReport = () => {
    printOfficialSchoolDocument({
      kind: 'denetim_tutanagi',
      title: 'ÜCRETSİZ MEB DERS KİTABI DAĞITIM VE EKSİK / FAZLA RAPORU',
      dateTr: new Date().toLocaleDateString('tr-TR'),
      subjectText: 'Pursaklar İlçe Millî Eğitim Müdürlüğüne Sunulmak Üzere Kitap Stok Çizelgesi',
      bodyText:
        'Okulumuz öğrencilerine dağıtılan ücretsiz ders kitapları ile depo fazlası / ihtiyaç duyulan kitap sayıları aşağıda çıkarılmıştır.',
      tableHeaders: ['Sınıf', 'Ders / Kitap', 'İhtiyaç', 'Gelen', 'Dağıtılan', 'Eksik / Fazla'],
      tableRows: state.textbookStocks.map((t) => {
        const diff = t.receivedCount - t.neededCount;
        return [
          t.grade,
          t.subject,
          String(t.neededCount),
          String(t.receivedCount),
          String(t.distributedCount),
          diff < 0 ? `${Math.abs(diff)} EKSİK` : diff > 0 ? `+${diff} FAZLA` : 'Tam',
        ];
      }),
      principalName,
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ShieldCheck className="w-5 h-5" />}
        title="Denetim, İSG & Demirbaş"
        subtitle="Kantin EK-1 ve Servis EK-6 aylık komisyon tutanakları, İSG ekipman takibi, etkileşimli tahta zimmeti ve ücretsiz MEB kitap stoku tek merkezde."
        badge={<GlassBadge variant="lime">MEB Mevzuat Merkezi</GlassBadge>}
      />

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Denetim Tutanağı"
          value={state.inspections.length}
          hint="Kantin EK-1 & Servis EK-6"
          icon={<ClipboardCheck className="w-4 h-4" />}
        />
        <StatCard
          label="İSG Yaklaşan / Acil"
          value={expiringIsgCount}
          hint={`${state.isgAssets.length} kayıtlı ekipman`}
          tone={expiringIsgCount > 0 ? 'warning' : 'success'}
          icon={<Flame className="w-4 h-4" />}
        />
        <StatCard
          label="Kayıtlı Demirbaş"
          value={state.inventoryItems.length}
          hint={faultyInventoryCount > 0 ? `${faultyInventoryCount} arızalı/serviste` : 'Tümü sağlam'}
          tone={faultyInventoryCount > 0 ? 'danger' : 'accent'}
          icon={<Monitor className="w-4 h-4" />}
        />
        <StatCard
          label="MEB Kitap Eksiği"
          value={textbookDeficitTotal}
          hint={`${state.textbookStocks.length} ders kalemi`}
          tone={textbookDeficitTotal > 0 ? 'warning' : 'success'}
          icon={<BookOpen className="w-4 h-4" />}
        />
      </div>

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          {
            id: 'inspections',
            label: 'Aylık Denetim (EK-1 / EK-6) & İSG',
            badge: state.inspections.length + state.isgAssets.length || undefined,
          },
          {
            id: 'inventory',
            label: 'Demirbaş & Akıllı Tahta Zimmet',
            badge: state.inventoryItems.length || undefined,
          },
          ...(isAcademic
            ? [
                {
                  id: 'textbooks' as const,
                  label: 'MEB Ders Kitapları Stok',
                  badge: state.textbookStocks.length || undefined,
                },
              ]
            : []),
        ]}
      />

      {/* ====================================================================
          TAB 1: MONTHLY INSPECTIONS (EK-1 / EK-6) + İSG ASSETS (#2)
         ==================================================================== */}
      {tab === 'inspections' && (
        <div className="space-y-4">
          {/* Interactive EK-1 / EK-6 Form */}
          <GlassCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-ink)]" />
                  Yeni Aylık Denetim Tutanağı Doldur
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Hazır 15 maddelik MEB kontrol listesini işaretleyin; kaydedip tek tıkla imzalı A4 Komisyon Tutanağı alın.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <GlassButton
                  size="sm"
                  variant={inspKind === 'kantin_ek1' ? 'primary' : 'secondary'}
                  onClick={() => switchInspectionKind('kantin_ek1')}
                >
                  Kantin EK-1 (15 Madde)
                </GlassButton>
                <GlassButton
                  size="sm"
                  variant={inspKind === 'servis_ek6' ? 'primary' : 'secondary'}
                  onClick={() => switchInspectionKind('servis_ek6')}
                >
                  Servis EK-6 (15 Madde)
                </GlassButton>
              </div>
            </div>

            <form onSubmit={handleSaveInspection} className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>
                    {inspKind === 'kantin_ek1' ? 'Denetlenen Birim' : 'Servis Plakası / Güzergah'}
                  </label>
                  <input
                    type="text"
                    required
                    value={inspTarget}
                    onChange={(e) => setInspTarget(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Komisyon Üyeleri</label>
                  <input
                    type="text"
                    value={inspMembers}
                    onChange={(e) => setInspMembers(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
                {inspItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setInspItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, passed: !x.passed } : x))
                      )
                    }
                    className={`p-2.5 rounded-2xl border text-left flex items-start gap-2.5 cursor-pointer transition-colors ${
                      item.passed
                        ? 'glass-pill border-emerald-500/30'
                        : 'bg-[#FF3B30]/12 border-[#FF3B30]/45'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-lg flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                        item.passed ? 'bg-emerald-500 text-white' : 'bg-[#FF3B30] text-white'
                      }`}
                    >
                      {item.passed ? '✓' : '✗'}
                    </span>
                    <span className="text-xs leading-snug">
                      <strong>{idx + 1}.</strong> {item.label}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={inspNote}
                  onChange={(e) => setInspNote(e.target.value)}
                  placeholder="Eksik tespit edilen hususlar / verilen süre notu (isteğe bağlı)..."
                  className={inputClass}
                />
                <GlassButton type="submit" variant="primary" disabled={busyInsp} className="shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  Tutanağı Kaydet ({inspItems.filter((i) => i.passed).length}/15 Uygun)
                </GlassButton>
              </div>
            </form>
          </GlassCard>

          {/* Past Inspections */}
          <GlassCard className="space-y-2.5">
            <h3 className="text-sm font-extrabold">Arşivlenen Denetim Tutanakları ({state.inspections.length})</h3>
            {state.inspections.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Henüz kayıtlı aylık denetim tutanağı yok.
              </p>
            ) : (
              <div className="space-y-2">
                {state.inspections.map((rec) => {
                  const okCount = rec.items.filter((i) => i.passed).length;
                  return (
                    <div
                      key={rec.id}
                      className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <GlassBadge variant={rec.kind === 'kantin_ek1' ? 'lime' : 'info'}>
                            {rec.kind === 'kantin_ek1' ? 'Kantin EK-1' : 'Servis EK-6'}
                          </GlassBadge>
                          <GlassBadge
                            variant={
                              rec.overallResult === 'Uygun'
                                ? 'success'
                                : rec.overallResult === 'Uygun Değil'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {rec.overallResult} ({okCount}/{rec.items.length})
                          </GlassBadge>
                          <span className="text-xs font-extrabold">{rec.targetName}</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                          Tarih: {rec.date.split('-').reverse().join('.')} • {rec.commissionMembers}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <GlassButton size="sm" variant="secondary" onClick={() => printInspection(rec)}>
                          <Printer className="w-3.5 h-3.5" />
                          A4 Tutanak
                        </GlassButton>
                        {isManager && (
                          <GlassButton
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              runEcosystemAction(() => apiClient.deleteInspection(rec.id), {
                                title: 'Tutanak Silindi',
                              })
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </GlassButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* İSG Equipment & Drill Expiry Tracker */}
          <GlassCard className="space-y-3.5">
            <div>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                İSG Dosyası — Yangın Tüpü, Ecza Dolabı & Tahliye Tatbikatı Takibi
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Son kontrol tarihi 30 günün altına düşen ekipmanlar otomatik uyarı rozetiyle işaretlenir.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isgName.trim()) return;
                await runEcosystemAction(
                  () =>
                    apiClient.createIsgAsset({
                      kind: isgKind,
                      name: isgName.trim(),
                      location: isgLoc.trim(),
                      lastCheckedDate: getTurkeyTodayIso(),
                      nextDueDate: isgDue,
                    }),
                  { title: 'İSG Kaydı Eklendi' }
                );
                setIsgName('');
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
            >
              <div className="md:col-span-3">
                <label className={labelClass}>İSG Türü</label>
                <select
                  value={isgKind}
                  onChange={(e) => setIsgKind(e.target.value as IsgAssetRecord['kind'])}
                  className={inputClass}
                >
                  <option value="Yangın Tüpü">Yangın Tüpü</option>
                  <option value="Ecza Dolabı">Ecza Dolabı</option>
                  <option value="Tahliye Tatbikatı">Tahliye Tatbikatı</option>
                  <option value="Elektrik / Kazan Bakımı">Elektrik / Kazan Bakımı</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Ekipman / Tatbikat Adı</label>
                <input
                  type="text"
                  required
                  value={isgName}
                  onChange={(e) => setIsgName(e.target.value)}
                  placeholder="Örn. 6 kg KKT Tüp #1"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-3">
                <label className={labelClass}>Konum</label>
                <input
                  type="text"
                  value={isgLoc}
                  onChange={(e) => setIsgLoc(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-3 flex gap-2">
                <div className="flex-1">
                  <label className={labelClass}>Sonraki Kontrol</label>
                  <input
                    type="date"
                    required
                    value={isgDue}
                    onChange={(e) => setIsgDue(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <GlassButton type="submit" variant="primary" className="self-end">
                  <Plus className="w-4 h-4" />
                </GlassButton>
              </div>
            </form>

            {state.isgAssets.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {state.isgAssets.map((a) => {
                  const left = daysUntil(a.nextDueDate);
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        left < 0
                          ? 'bg-[#FF3B30]/12 border-[#FF3B30]/40'
                          : left <= 30
                          ? 'bg-amber-500/12 border-amber-500/40'
                          : 'glass-pill border-[var(--border-glass)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <GlassBadge variant={left < 0 ? 'danger' : left <= 30 ? 'warning' : 'success'}>
                            {left < 0
                              ? `${Math.abs(left)} gün gecikti!`
                              : left <= 30
                              ? `${left} gün kaldı`
                              : 'Güncel'}
                          </GlassBadge>
                          <span className="text-xs font-extrabold truncate">{a.name}</span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                          {a.kind} • {a.location} • Sonraki: {a.nextDueDate.split('-').reverse().join('.')}
                        </p>
                      </div>
                      {isManager && (
                        <GlassButton
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            runEcosystemAction(() => apiClient.deleteIsgAsset(a.id), {
                              title: 'İSG Kaydı Silindi',
                            })
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </GlassButton>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* ====================================================================
          TAB 2: INVENTORY / SMARTBOARD (ETAP) QR REGISTRY (#7)
         ==================================================================== */}
      {tab === 'inventory' && (
        <div className="space-y-4">
          <GlassCard className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[var(--accent-ink)]" />
                  Demirbaş, Akıllı Tahta (ETAP) & Sınıf Zimmet Envanteri
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Arızalanan tahta veya bilgisayarda tek tıkla “Arıza Bildir”e bastığınızda hem cihaz Arızalı işaretlenir hem Arıza & İş Emri otomatik açılır.
                </p>
              </div>
              {state.inventoryItems.length > 0 && (
                <GlassButton size="sm" variant="secondary" onClick={printInventoryZimmet}>
                  <Printer className="w-3.5 h-3.5" />
                  A4 Zimmet Listesi
                </GlassButton>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!invName.trim()) return;
                await runEcosystemAction(
                  () =>
                    apiClient.createInventoryItem({
                      code: invCode.trim() || undefined,
                      name: invName.trim(),
                      category: invCat,
                      location: invLoc.trim(),
                      serialNo: invSerial.trim() || undefined,
                      assignedToName: invAssigned.trim() || undefined,
                    }),
                  { title: 'Demirbaş Envantere Eklendi' }
                );
                setInvCode('');
                setInvName('');
                setInvSerial('');
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
            >
              <div className="lg:col-span-2">
                <label className={labelClass}>TİF / QR Kod</label>
                <input
                  type="text"
                  value={invCode}
                  onChange={(e) => setInvCode(e.target.value)}
                  placeholder="Otomatik"
                  className={inputClass}
                />
              </div>
              <div className="lg:col-span-3">
                <label className={labelClass}>Cihaz / Demirbaş Adı</label>
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="Örn. Vestel Faz-3 Etkileşimli Tahta"
                  className={inputClass}
                />
              </div>
              <div className="lg:col-span-2">
                <label className={labelClass}>Kategori</label>
                <select
                  value={invCat}
                  onChange={(e) => setInvCat(e.target.value as InventoryAssetRecord['category'])}
                  className={inputClass}
                >
                  <option value="Etkileşimli Tahta">Etkileşimli Tahta</option>
                  <option value="Bilgisayar / Yazıcı">Bilgisayar / Yazıcı</option>
                  <option value="Laboratuvar">Laboratuvar</option>
                  <option value="Mobilya / Demirbaş">Mobilya / Demirbaş</option>
                  <option value="Spor / Müzik">Spor / Müzik</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className={labelClass}>Mahal / Sınıf</label>
                <input
                  type="text"
                  value={invLoc}
                  onChange={(e) => setInvLoc(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="lg:col-span-3 flex gap-2">
                <input
                  type="text"
                  value={invAssigned}
                  onChange={(e) => setInvAssigned(e.target.value)}
                  placeholder="Zimmet Sorumlusu..."
                  className={inputClass}
                />
                <GlassButton type="submit" variant="primary">
                  Ekle
                </GlassButton>
              </div>
            </form>
          </GlassCard>

          {state.inventoryItems.length === 0 ? (
            <EmptyState
              icon={<Monitor className="w-7 h-7" />}
              title="Henüz demirbaş kaydı yok"
              description="Sınıflardaki etkileşimli tahtaları, yazıcıları ve laboratuvar cihazlarını ekleyerek arıza ve zimmet takibini başlatın."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.inventoryItems.map((it) => (
                <GlassCard key={it.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[var(--accent-ink)]">
                        {it.code}
                      </span>
                      <GlassBadge
                        variant={
                          it.condition === 'Sağlam'
                            ? 'success'
                            : it.condition === 'Arızalı'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {it.condition}
                      </GlassBadge>
                    </div>
                    <h4 className="text-sm font-extrabold">{it.name}</h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {it.category} • <strong>{it.location}</strong>
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Zimmet: {it.assignedToName}
                      {it.serialNo ? ` • Seri: ${it.serialNo}` : ''}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-between gap-1.5">
                    {it.condition !== 'Arızalı' ? (
                      <GlassButton
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          runEcosystemAction(
                            () => apiClient.reportInventoryFault(it.id, `${it.location} ${it.name} arıza bildirimi`),
                            {
                              title: 'Arıza İş Emri Otomatik Açıldı',
                              description: 'Destek personeli ve idare bilgilendirildi.',
                            }
                          )
                        }
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Arıza Bildir
                      </GlassButton>
                    ) : (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(
                            () => apiClient.updateInventoryItem(it.id, { condition: 'Sağlam' }),
                            { title: 'Demirbaş Sağlam İşaretlendi' }
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sağlam Yap
                      </GlassButton>
                    )}

                    {isManager && (
                      <GlassButton
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Demirbaşı Sil',
                            message: `${it.name} (${it.code}) kaydı silinsin mi?`,
                            danger: true,
                          });
                          if (ok) {
                            await runEcosystemAction(() => apiClient.deleteInventoryItem(it.id), {
                              title: 'Kayıt Silindi',
                            });
                          }
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </GlassButton>
                    )}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 3: MEB FREE TEXTBOOK STOCK & DEFICIT/SURPLUS (#8)
         ==================================================================== */}
      {tab === 'textbooks' && isAcademic && (
        <div className="space-y-4">
          <GlassCard className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--accent-ink)]" />
                  Ücretsiz MEB Ders Kitabı Dağıtım & Eksik / Fazla Stok Tablosu
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Dönem başı kitap dağıtımında eksik veya fazla kitapları otomatik hesaplayın ve İlçe MEM raporunu tek tıkla yazdırın.
                </p>
              </div>
              {state.textbookStocks.length > 0 && (
                <GlassButton size="sm" variant="secondary" onClick={printTextbookReport}>
                  <Printer className="w-3.5 h-3.5" />
                  A4 İlçe MEM Raporu
                </GlassButton>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!tbSubject.trim()) return;
                await runEcosystemAction(
                  () =>
                    apiClient.createTextbookStock({
                      grade: tbGrade,
                      subject: tbSubject.trim(),
                      neededCount: Number(tbNeeded) || 0,
                      receivedCount: Number(tbReceived) || 0,
                      distributedCount: Number(tbDistributed) || 0,
                    }),
                  { title: 'Ders Kitabı Stoğu Kaydedildi' }
                );
              }}
              className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end"
            >
              <div>
                <label className={labelClass}>Sınıf</label>
                <select
                  value={tbGrade}
                  onChange={(e) => setTbGrade(e.target.value as TextbookStockRecord['grade'])}
                  className={inputClass}
                >
                  <option value="5. Sınıf">5. Sınıf</option>
                  <option value="6. Sınıf">6. Sınıf</option>
                  <option value="7. Sınıf">7. Sınıf</option>
                  <option value="8. Sınıf">8. Sınıf</option>
                </select>
              </div>
              <div className="col-span-1 sm:col-span-2">
                <label className={labelClass}>Ders / Kitap Adı</label>
                <input
                  type="text"
                  required
                  value={tbSubject}
                  onChange={(e) => setTbSubject(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>İhtiyaç</label>
                <input
                  type="number"
                  min={0}
                  value={tbNeeded}
                  onChange={(e) => setTbNeeded(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Gelen</label>
                <input
                  type="number"
                  min={0}
                  value={tbReceived}
                  onChange={(e) => setTbReceived(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className={labelClass}>Dağıtılan</label>
                  <input
                    type="number"
                    min={0}
                    value={tbDistributed}
                    onChange={(e) => setTbDistributed(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <GlassButton type="submit" variant="primary" className="self-end">
                  <Plus className="w-4 h-4" />
                </GlassButton>
              </div>
            </form>
          </GlassCard>

          {state.textbookStocks.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-7 h-7" />}
              title="Henüz ders kitabı stoğu girilmedi"
              description="Sınıf düzeylerine göre gelen ve dağıtılan MEB kitap adetlerini kaydedin."
            />
          ) : (
            <GlassCard className="overflow-x-auto">
              <table className="w-full text-xs border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-[var(--border-glass)] text-left text-[var(--text-secondary)]">
                    <th className="py-2 px-2">Sınıf & Kitap</th>
                    <th className="py-2 px-2 text-center">İhtiyaç</th>
                    <th className="py-2 px-2 text-center">Gelen</th>
                    <th className="py-2 px-2 text-center">Dağıtılan</th>
                    <th className="py-2 px-2 text-center">Durum (Eksik / Fazla)</th>
                    <th className="py-2 px-2 text-right">Hızlı İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-glass)] tabular-nums">
                  {state.textbookStocks.map((t) => {
                    const diff = t.receivedCount - t.neededCount;
                    return (
                      <tr key={t.id}>
                        <td className="py-2.5 px-2 font-bold">
                          <GlassBadge variant="lime" className="mr-1.5">
                            {t.grade}
                          </GlassBadge>
                          {t.subject}
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold">{t.neededCount}</td>
                        <td className="py-2.5 px-2 text-center font-bold">{t.receivedCount}</td>
                        <td className="py-2.5 px-2 text-center font-bold">{t.distributedCount}</td>
                        <td className="py-2.5 px-2 text-center">
                          {diff < 0 ? (
                            <GlassBadge variant="danger">
                              <AlertTriangle className="w-3 h-3" /> {Math.abs(diff)} Eksik
                            </GlassBadge>
                          ) : diff > 0 ? (
                            <GlassBadge variant="info">+{diff} Depo Fazlası</GlassBadge>
                          ) : (
                            <GlassBadge variant="success">Tam Denk</GlassBadge>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <GlassButton
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                runEcosystemAction(() =>
                                  apiClient.updateTextbookStock(t.id, {
                                    distributedCount: t.distributedCount + 1,
                                  })
                                )
                              }
                            >
                              +1 Dağıt
                            </GlassButton>
                            {isManager && (
                              <GlassButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  runEcosystemAction(() => apiClient.deleteTextbookStock(t.id), {
                                    title: 'Kitap Kaydı Silindi',
                                  })
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </GlassButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </GlassCard>
          )}
        </div>
      )}
    </div>
  );
};
