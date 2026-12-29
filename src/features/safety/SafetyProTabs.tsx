import React, { useState } from 'react';
import {
  CheckCircle2,
  HeartPulse,
  PackageSearch,
  Plus,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { LostItemRecord, PhoneCustodyRecord, ShiftKind } from '@/types';
import { getTurkeyTodayIso } from '@/utils/format';

// ============================================================================
// #5: KAYIP EŞYA VİTRİNİ (/veli İLE SENKRON) & TELEFON EMANET KUTUSU
// ============================================================================
export const LostAndPhoneTabs: React.FC = () => {
  const { state, runEcosystemAction, notify } = useApp();

  // Lost & Found form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LostItemRecord['category']>('Giyim / Hırka');
  const [foundLocation, setFoundLocation] = useState('Ön Bahçe');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [claimInputs, setClaimInputs] = useState<Record<string, string>>({});

  // Phone custody form
  const [pStudentId, setPStudentId] = useState('');
  const [pStudentName, setPStudentName] = useState('');
  const [pClassName, setPClassName] = useState('');
  const [pShift, setPShift] = useState<ShiftKind>('morning');
  const [pDevice, setPDevice] = useState('Cep Telefonu');
  const [pKind, setPKind] = useState<PhoneCustodyRecord['kind']>('Günlük Emanet');

  const handlePhotoUpload = (file?: File) => {
    if (!file) return;
    if (file.size > 1_200_000) {
      notify('Dosya Büyük', 'Lütfen 1.2 MB altında bir fotoğraf seçin.', 'normal', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      {/* SECTION A: LOST & FOUND */}
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <PackageSearch className="w-4 h-4 text-[var(--accent-ink)]" />
            Kayıp Eşya Vitrini (Veli Portalında Anlık Yayınlanır)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Okulda bulunan hırka, suluk, gözlük ve çantaları fotoğraflı kaydedin; veliler /veli ekranından görüp güvenlikten teslim alabilir.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createLostItem({
                  title: title.trim(),
                  category,
                  foundLocation: foundLocation.trim(),
                  foundDate: getTurkeyTodayIso(),
                  photoDataUrl,
                }),
              { title: 'Kayıp Eşya Vitrine Eklendi' }
            );
            setTitle('');
            setPhotoDataUrl(undefined);
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-3">
            <label className={labelClass}>Eşya Adı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. Lacivert Kapüşonlu Hırka"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as LostItemRecord['category'])}
              className={inputClass}
            >
              <option value="Giyim / Hırka">Giyim / Hırka</option>
              <option value="Suluk / Beslenme">Suluk / Beslenme</option>
              <option value="Gözlük / Saat">Gözlük / Saat</option>
              <option value="Çanta / Kırtasiye">Çanta / Kırtasiye</option>
              <option value="Anahtar / Kart">Anahtar / Kart</option>
              <option value="Diğer">Diğer</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Bulunduğu Yer</label>
            <input
              type="text"
              value={foundLocation}
              onChange={(e) => setFoundLocation(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <label className="flex-1 min-h-[42px] px-3 rounded-2xl glass-pill text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {photoDataUrl ? 'Foto Hazır ✓' : 'Fotoğraf'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
            </label>
            <GlassButton type="submit" variant="primary">
              <Plus className="w-4 h-4" />
            </GlassButton>
          </div>
        </form>

        {state.lostItems.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="w-6 h-6" />}
            title="Bekleyen kayıp eşya yok"
            description="Bulunan eşyaları eklediğinizde burada ve Veli Portalında listelenir."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.lostItems.map((item) => (
              <div key={item.id} className="p-3 rounded-2xl glass-pill space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  {item.photoDataUrl && (
                    <img
                      src={item.photoDataUrl}
                      alt={item.title}
                      className="w-full h-32 object-cover rounded-xl"
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <GlassBadge variant={item.status === 'Teslim Edildi' ? 'success' : 'warning'}>
                      {item.status}
                    </GlassBadge>
                    <span className="text-[11px] text-[var(--text-muted)]">{item.category}</span>
                  </div>
                  <p className="text-sm font-extrabold">{item.title}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Yer: {item.foundLocation} • {item.foundDate.split('-').reverse().join('.')}
                  </p>
                  {item.claimedByName && (
                    <p className="text-[11px] text-emerald-500 font-semibold">
                      Teslim Alan: {item.claimedByName}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-[var(--border-glass)]">
                  {item.status === 'Güvenlikte Bekliyor' && (
                    <>
                      <input
                        type="text"
                        value={claimInputs[item.id] || ''}
                        onChange={(e) =>
                          setClaimInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Teslim alan adı..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[var(--surface-input)] border border-[var(--border-glass)] text-xs"
                      />
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(
                            () =>
                              apiClient.claimLostItem(
                                item.id,
                                (claimInputs[item.id] || 'Öğrenci / Veli').trim()
                              ),
                            { title: 'Kayıp Eşya Teslim Edildi' }
                          )
                        }
                      >
                        Teslim Et
                      </GlassButton>
                    </>
                  )}
                  <GlassButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.deleteLostItem(item.id), {
                        title: 'Kayıt Silindi',
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* SECTION B: STUDENT PHONE CUSTODY BOX */}
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[var(--accent-ink)]" />
            Öğrenci Telefon Emanet Kutusu (Sabah Al / Çıkış İade)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            MEB sınıf içi telefon yasağı kapsamında sabah teslim alınan veya idareye bırakılan cihazların çıkış iadesini takip edin.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pStudentId && !pStudentName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createPhoneCustody({
                  date: getTurkeyTodayIso(),
                  shift: pShift,
                  studentId: pStudentId || undefined,
                  studentName: pStudentName.trim() || undefined,
                  className: pClassName.trim() || undefined,
                  deviceLabel: pDevice.trim() || 'Cep Telefonu',
                  kind: pKind,
                }),
              { title: 'Telefon Emanet Alındı' }
            );
            setPStudentName('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-3">
            <label className={labelClass}>Öğrenci (Kayıtlı)</label>
            <select
              value={pStudentId}
              onChange={(e) => setPStudentId(e.target.value)}
              className={inputClass}
            >
              <option value="">Manuel isim gir...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • {s.fullName}
                  {s.healthAlert?.allowHealthPhone ? ' [Sağlık İzni]' : ''}
                </option>
              ))}
            </select>
          </div>
          {!pStudentId && (
            <>
              <div className="md:col-span-2">
                <label className={labelClass}>Öğrenci Adı</label>
                <input
                  type="text"
                  required
                  value={pStudentName}
                  onChange={(e) => setPStudentName(e.target.value)}
                  placeholder="Ad Soyad"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-1">
                <label className={labelClass}>Şube</label>
                <input
                  type="text"
                  value={pClassName}
                  onChange={(e) => setPClassName(e.target.value)}
                  placeholder="8-A"
                  className={inputClass}
                />
              </div>
            </>
          )}
          <div className="md:col-span-2">
            <label className={labelClass}>Devre</label>
            <select
              value={pShift}
              onChange={(e) => setPShift(e.target.value as ShiftKind)}
              className={inputClass}
            >
              <option value="morning">Sabahçı</option>
              <option value="afternoon">Öğleci</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Teslim Türü</label>
            <select
              value={pKind}
              onChange={(e) => setPKind(e.target.value as PhoneCustodyRecord['kind'])}
              className={inputClass}
            >
              <option value="Günlük Emanet">Günlük Emanet</option>
              <option value="Kural İhlali (Veli Teslim)">Kural İhlali (Veli)</option>
            </select>
          </div>
          <div className={pStudentId ? 'md:col-span-5 flex gap-2' : 'md:col-span-2 flex gap-2'}>
            <input
              type="text"
              value={pDevice}
              onChange={(e) => setPDevice(e.target.value)}
              placeholder="Cihaz / Kılıf rengi"
              className={inputClass}
            />
            <GlassButton type="submit" variant="primary">
              Al
            </GlassButton>
          </div>
        </form>

        {state.phoneCustodyLogs.length > 0 && (
          <div className="space-y-2">
            {state.phoneCustodyLogs.slice(0, 15).map((log) => {
              const stu = log.studentId
                ? state.students.find((s) => s.id === log.studentId)
                : undefined;
              return (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={log.status === 'İade Edildi' ? 'success' : 'warning'}>
                        {log.status}
                      </GlassBadge>
                      <GlassBadge variant={log.kind.includes('Veli') ? 'danger' : 'info'}>
                        {log.kind}
                      </GlassBadge>
                      {stu?.healthAlert?.allowHealthPhone && (
                        <GlassBadge variant="danger">
                          <HeartPulse className="w-3 h-3" /> Sağlık İstisnası
                        </GlassBadge>
                      )}
                      <span className="text-xs font-extrabold">
                        {log.studentName} ({log.className})
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                      Cihaz: {log.deviceLabel} • Teslim Alan: {log.receivedByName}
                      {log.returnedToName ? ` • İade: ${log.returnedToName}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {log.status === 'Teslim Alındı' && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(
                            () => apiClient.returnPhoneCustody(log.id, log.studentName),
                            { title: 'Telefon İade Edildi' }
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Çıkışta İade Et
                      </GlassButton>
                    )}
                    <GlassButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        runEcosystemAction(() => apiClient.deletePhoneCustody(log.id), {
                          title: 'Kayıt Silindi',
                        })
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
