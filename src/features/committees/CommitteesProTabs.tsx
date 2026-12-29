import React, { useMemo, useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Medal,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Trophy,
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
import { SchoolTournament, SchoolTripRecord, SocialActivityRecord } from '@/types';
import { getTurkeyTodayIso } from '@/utils/format';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

// ============================================================================
// #9: OKUL GEZİLERİ EVRAK PAKETİ & e-OKUL SOSYAL ETKİNLİK MODÜLÜ
// ============================================================================
export const TripsAndSocialActivitiesTab: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [tTitle, setTTitle] = useState('');
  const [tDest, setTDest] = useState('');
  const [tDate, setTDate] = useState(() => getTurkeyTodayIso());
  const tDep = '09:00';
  const tRet = '15:30';
  const [tClass, setTClass] = useState('');
  const [tVehicle, setTVehicle] = useState('');

  // Social activity form
  const [sTitle, setSTitle] = useState('');
  const sDate = getTurkeyTodayIso();
  const [sArea, setSArea] = useState<SocialActivityRecord['area']>('Kültürel');
  const [sLevel, setSLevel] = useState<SocialActivityRecord['level']>('Katılım');
  const [sScope, setSScope] = useState<SocialActivityRecord['scope']>('Okul İçi');
  const [sStudents, setSStudents] = useState('');

  const principalName =
    state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';

  const classNames = useMemo(() => {
    const s = new Set<string>();
    state.students.forEach((x) => s.add(x.className));
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [state.students]);

  const printTripConsent = (trip: SchoolTripRecord) => {
    printOfficialSchoolDocument({
      kind: 'veli_gezi_izni',
      title: `OKUL GEZİSİ VELİ İZİN BELGESİ — ${trip.title.toUpperCase()}`,
      dateTr: trip.date.split('-').reverse().join('.'),
      subjectText: `${trip.destination} Gezisi Veli Muvafakatnamesi`,
      personClassOrTitle: trip.classNames.join(', ') || '........',
      personName: '........................................',
      principalName,
      bodyText: `Okulumuz tarafından ${trip.date.split('-').reverse().join('.')} tarihinde ${trip.departureTime} – ${trip.returnTime} saatleri arasında "${trip.destination}" güzergahında düzenlenecek "${trip.title}" gezisine (Kafile Başkanı: ${trip.leadTeacherName}${trip.vehicleInfo ? `, Araç: ${trip.vehicleInfo}` : ''}) öğrencimin katılmasına izin veriyorum.`,
    });
  };

  return (
    <div className="space-y-4">
      {/* SCHOOL TRIPS */}
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Bus className="w-4 h-4 text-[var(--accent-ink)]" />
            Okul Gezisi Planlama & A4 Veli İzin Belgesi Paketi
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Gezi planını oluşturun; şubedeki öğrenciler otomatik eklenir, tek tıkla A4 Veli İzin Dilekçesi yazdırıp imza teslim durumunu işaretleyin.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tTitle.trim() || !tDest.trim()) return;
            const chosenClasses = tClass ? [tClass] : [];
            const participantStudentIds = tClass
              ? state.students.filter((s) => s.className === tClass).map((s) => s.id)
              : [];
            await runEcosystemAction(
              () =>
                apiClient.createSchoolTrip({
                  title: tTitle.trim(),
                  destination: tDest.trim(),
                  date: tDate,
                  departureTime: tDep,
                  returnTime: tRet,
                  classNames: chosenClasses,
                  vehicleInfo: tVehicle.trim() || undefined,
                  participantStudentIds,
                }),
              { title: 'Okul Gezisi Planlandı' }
            );
            setTTitle('');
            setTDest('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-3">
            <label className={labelClass}>Gezi Adı</label>
            <input
              type="text"
              required
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              placeholder="Örn. Anıtkabir & MTA Müzesi"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Gidilecek Yer</label>
            <input
              type="text"
              required
              value={tDest}
              onChange={(e) => setTDest(e.target.value)}
              placeholder="Çankaya / Ankara"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Tarih</label>
            <input
              type="date"
              value={tDate}
              onChange={(e) => setTDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Şube</label>
            <select value={tClass} onChange={(e) => setTClass(e.target.value)} className={inputClass}>
              <option value="">Karma / Genel</option>
              {classNames.map((cn) => (
                <option key={cn} value={cn}>
                  {cn}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <input
              type="text"
              value={tVehicle}
              onChange={(e) => setTVehicle(e.target.value)}
              placeholder="Plaka"
              className={inputClass}
            />
            <GlassButton type="submit" variant="primary">
              <Plus className="w-4 h-4" />
            </GlassButton>
          </div>
        </form>

        {state.schoolTrips.length > 0 && (
          <div className="space-y-2.5">
            {state.schoolTrips.map((trip) => (
              <div key={trip.id} className="p-3 rounded-2xl glass-pill space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant={trip.status === 'Onaylandı' ? 'success' : 'lime'}>
                        {trip.status}
                      </GlassBadge>
                      <span className="text-sm font-extrabold">{trip.title}</span>
                      <span className="text-xs text-[var(--text-secondary)]">({trip.destination})</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {trip.date.split('-').reverse().join('.')} • {trip.departureTime}–{trip.returnTime} • Kafile: {trip.leadTeacherName}
                      {trip.participantStudentIds.length > 0
                        ? ` • Veli İzni: ${trip.approvedConsentStudentIds.length}/${trip.participantStudentIds.length}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {trip.status === 'Planlanıyor' && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(
                            () => apiClient.updateSchoolTrip(trip.id, { status: 'Onaylandı' }),
                            { title: 'Gezi Onaylandı' }
                          )
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Onayla
                      </GlassButton>
                    )}
                    <GlassButton size="sm" variant="secondary" onClick={() => printTripConsent(trip)}>
                      <Printer className="w-3.5 h-3.5" /> A4 İzin Belgesi
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        runEcosystemAction(() => apiClient.deleteSchoolTrip(trip.id), {
                          title: 'Gezi Silindi',
                        })
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* e-OKUL SOCIAL ACTIVITIES */}
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" />
            e-Okul Sosyal Etkinlik Modülü Ön Hazırlık
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Öğrencilerin Katılım, Ürün Ortaya Koyma, Performans ve Derece etkinliklerini kurul onayına hazırlayıp e-Okul giriş durumunu takip edin.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!sTitle.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createSocialActivity({
                  title: sTitle.trim(),
                  date: sDate,
                  area: sArea,
                  level: sLevel,
                  scope: sScope,
                  studentNames: sStudents.trim() || 'Katılımcı Öğrenciler',
                }),
              { title: 'Sosyal Etkinlik Kaydedildi' }
            );
            setSTitle('');
            setSStudents('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-3">
            <label className={labelClass}>Etkinlik Adı</label>
            <input
              type="text"
              required
              value={sTitle}
              onChange={(e) => setSTitle(e.target.value)}
              placeholder="Örn. TÜBİTAK 4006 Bilim Fuarı"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Alan</label>
            <select
              value={sArea}
              onChange={(e) => setSArea(e.target.value as SocialActivityRecord['area'])}
              className={inputClass}
            >
              <option value="Bilimsel">Bilimsel</option>
              <option value="Kültürel">Kültürel</option>
              <option value="Sanatsal">Sanatsal</option>
              <option value="Sportif">Sportif</option>
              <option value="Toplum Hizmeti">Toplum Hizmeti</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Düzey</label>
            <select
              value={sLevel}
              onChange={(e) => setSLevel(e.target.value as SocialActivityRecord['level'])}
              className={inputClass}
            >
              <option value="Katılım">Katılım</option>
              <option value="Ürün Ortaya Koyma">Ürün Ortaya Koyma</option>
              <option value="Performans Gösterme">Performans Gösterme</option>
              <option value="Derece">Derece</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Kapsam</label>
            <select
              value={sScope}
              onChange={(e) => setSScope(e.target.value as SocialActivityRecord['scope'])}
              className={inputClass}
            >
              <option value="Okul İçi">Okul İçi</option>
              <option value="İlçe">İlçe</option>
              <option value="İl">İl</option>
              <option value="Ulusal">Ulusal</option>
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <input
              type="text"
              value={sStudents}
              onChange={(e) => setSStudents(e.target.value)}
              placeholder="Öğrenci adları..."
              className={inputClass}
            />
            <GlassButton type="submit" variant="primary">
              <Plus className="w-4 h-4" />
            </GlassButton>
          </div>
        </form>

        {state.socialActivities.length > 0 && (
          <div className="space-y-2">
            {state.socialActivities.map((act) => (
              <div
                key={act.id}
                className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant="lime">{act.area}</GlassBadge>
                    <GlassBadge variant="info">
                      {act.level} • {act.scope}
                    </GlassBadge>
                    <GlassBadge
                      variant={
                        act.eOkulStatus === 'e-Okul İşlendi'
                          ? 'success'
                          : act.eOkulStatus === 'Kurul Onayladı'
                          ? 'warning'
                          : 'default'
                      }
                    >
                      {act.eOkulStatus}
                    </GlassBadge>
                  </div>
                  <p className="text-xs font-extrabold mt-1">{act.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Öğrenciler: {act.studentNames} • Danışman: {act.advisorName}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={act.eOkulStatus}
                    onChange={(e) =>
                      runEcosystemAction(
                        () =>
                          apiClient.updateSocialActivity(act.id, {
                            eOkulStatus: e.target.value as SocialActivityRecord['eOkulStatus'],
                          }),
                        { title: 'e-Okul Durumu Güncellendi' }
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-semibold"
                  >
                    <option value="Taslak">Taslak</option>
                    <option value="Kurul Onayladı">Kurul Onayladı</option>
                    <option value="e-Okul İşlendi">e-Okul İşlendi</option>
                  </select>
                  <GlassButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.deleteSocialActivity(act.id), {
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
    </div>
  );
};

// ============================================================================
// #19: OKUL İÇİ SPOR & KÜLTÜR TURNUVA FİKSTÜRÜ (/pano TV PANOSU SENKRON)
// ============================================================================
export const TournamentsTab: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SchoolTournament['category']>('Voleybol');
  const [teamsRaw, setTeamsRaw] = useState('8-A, 8-B, 7-A, 7-B');
  const [scores, setScores] = useState<Record<string, { a: string; b: string }>>({});

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[var(--accent-ink)]" />
            Okul İçi Spor & Kültür Turnuva Fikstürü (Dijital TV Panosu Senkron)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Sınıflar arası voleybol, futbol, satranç veya bilgi yarışması fikstürü otomatik oluşturulur; skorlar ve lider sınıf /pano TV ekranında canlı yayınlanır.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const teams = teamsRaw
              .split(/[,;\n]+/)
              .map((t) => t.trim())
              .filter(Boolean);
            if (!title.trim() || teams.length < 2) return;
            await runEcosystemAction(
              () => apiClient.createTournament({ title: title.trim(), category, teams }),
              { title: 'Turnuva Fikstürü Oluşturuldu' }
            );
            setTitle('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          <div className="md:col-span-4">
            <label className={labelClass}>Turnuva Adı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. 23 Nisan Sınıflar Arası Voleybol Kupası"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Branş / Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SchoolTournament['category'])}
              className={inputClass}
            >
              <option value="Futbol">Futbol</option>
              <option value="Voleybol">Voleybol</option>
              <option value="Basketbol">Basketbol</option>
              <option value="Dart">Dart</option>
              <option value="Satranç">Satranç</option>
              <option value="Bilgi Yarışması">Bilgi Yarışması</option>
            </select>
          </div>
          <div className="md:col-span-5 flex gap-2">
            <div className="flex-1">
              <label className={labelClass}>Takımlar / Şubeler (Virgülle)</label>
              <input
                type="text"
                required
                value={teamsRaw}
                onChange={(e) => setTeamsRaw(e.target.value)}
                className={inputClass}
              />
            </div>
            <GlassButton type="submit" variant="primary" className="self-end">
              Oluştur
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {state.tournaments.length === 0 ? (
        <EmptyState
          icon={<Trophy className="w-7 h-7" />}
          title="Aktif turnuva bulunmuyor"
          description="Sınıflar arası turnuva oluşturduğunuzda maç fikstürü, puan tablosu ve TV panosu canlı kartı otomatik açılır."
        />
      ) : (
        <div className="space-y-4">
          {state.tournaments.map((trn) => {
            // Compute standings
            const table = new Map<string, { team: string; o: number; g: number; b: number; m: number; pts: number; av: number }>();
            trn.teams.forEach((t) => table.set(t, { team: t, o: 0, g: 0, b: 0, m: 0, pts: 0, av: 0 }));
            trn.matches
              .filter((m) => m.played)
              .forEach((m) => {
                const a = table.get(m.teamA);
                const b = table.get(m.teamB);
                if (!a || !b) return;
                const sa = Number(m.scoreA || 0);
                const sb = Number(m.scoreB || 0);
                a.o += 1; b.o += 1;
                a.av += sa - sb; b.av += sb - sa;
                if (sa > sb) { a.g += 1; a.pts += 3; b.m += 1; }
                else if (sb > sa) { b.g += 1; b.pts += 3; a.m += 1; }
                else { a.b += 1; b.b += 1; a.pts += 1; b.pts += 1; }
              });
            const standings = Array.from(table.values()).sort(
              (x, y) => y.pts - x.pts || y.av - x.av
            );

            return (
              <GlassCard key={trn.id} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <GlassBadge variant="lime">{trn.category}</GlassBadge>
                    <h4 className="text-sm font-extrabold">{trn.title}</h4>
                    <GlassBadge variant={trn.status === 'Tamamlandı' ? 'success' : 'info'}>
                      {trn.status}
                    </GlassBadge>
                    {standings[0] && standings[0].o > 0 && (
                      <GlassBadge variant="warning">
                        <Medal className="w-3 h-3" /> Lider: {trn.champion || standings[0].team}
                      </GlassBadge>
                    )}
                  </div>
                  <GlassButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.deleteTournament(trn.id), {
                        title: 'Turnuva Silindi',
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>

                {/* Standings */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse min-w-[380px] tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border-glass)] text-[var(--text-secondary)]">
                        <th className="py-1.5 text-left">Sıra / Takım</th>
                        <th className="py-1.5 text-center">O</th>
                        <th className="py-1.5 text-center">G</th>
                        <th className="py-1.5 text-center">B</th>
                        <th className="py-1.5 text-center">M</th>
                        <th className="py-1.5 text-center">Av</th>
                        <th className="py-1.5 text-right">Puan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-glass)]">
                      {standings.map((row, idx) => (
                        <tr key={row.team}>
                          <td className="py-1.5 font-bold">
                            {idx + 1}. {row.team}
                          </td>
                          <td className="py-1.5 text-center">{row.o}</td>
                          <td className="py-1.5 text-center">{row.g}</td>
                          <td className="py-1.5 text-center">{row.b}</td>
                          <td className="py-1.5 text-center">{row.m}</td>
                          <td className="py-1.5 text-center">{row.av}</td>
                          <td className="py-1.5 text-right font-extrabold text-[var(--accent-ink)]">
                            {row.pts}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Matches */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {trn.matches.map((m) => {
                    const sc = scores[m.id] || {
                      a: m.scoreA !== undefined ? String(m.scoreA) : '',
                      b: m.scoreB !== undefined ? String(m.scoreB) : '',
                    };
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-2xl glass-pill flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold truncate">{m.teamA}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="number"
                            min={0}
                            value={sc.a}
                            onChange={(e) =>
                              setScores((prev) => ({
                                ...prev,
                                [m.id]: { a: e.target.value, b: sc.b },
                              }))
                            }
                            className="w-11 px-1.5 py-1 rounded-lg bg-[var(--surface-input)] border border-[var(--border-glass)] text-center font-bold tabular-nums"
                          />
                          <span>-</span>
                          <input
                            type="number"
                            min={0}
                            value={sc.b}
                            onChange={(e) =>
                              setScores((prev) => ({
                                ...prev,
                                [m.id]: { a: sc.a, b: e.target.value },
                              }))
                            }
                            className="w-11 px-1.5 py-1 rounded-lg bg-[var(--surface-input)] border border-[var(--border-glass)] text-center font-bold tabular-nums"
                          />
                        </div>
                        <span className="font-bold truncate">{m.teamB}</span>
                        <GlassButton
                          size="sm"
                          variant={m.played ? 'secondary' : 'primary'}
                          onClick={() =>
                            runEcosystemAction(
                              () =>
                                apiClient.updateTournamentMatch(trn.id, m.id, {
                                  scoreA: Number(sc.a) || 0,
                                  scoreB: Number(sc.b) || 0,
                                }),
                              { title: 'Maç Skoru Kaydedildi' }
                            )
                          }
                        >
                          Kaydet
                        </GlassButton>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
