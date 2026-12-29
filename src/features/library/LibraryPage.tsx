import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Plus,
  QrCode,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  SegmentedRail,
  StatCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { ProgressRing } from '@/components/ui/VisualKit';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { LibraryBook } from '@/types';
import { hasPermission } from '@/utils/rbac';

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const LibraryPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction, notify } = useApp();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'catalog' | 'loans' | 'stats'>('catalog');
  const [query, setQuery] = useState(() => searchParams.get('isbn') || '');

  // Add single or bulk books
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bAuthor, setBAuthor] = useState('');
  const [bIsbn, setBIsbn] = useState('');
  const [bCategory, setBCategory] = useState('Roman / Hikaye');
  const [bShelf, setBShelf] = useState('A-1');
  const [bCopies, setBCopies] = useState('1');
  const [bulkCsv, setBulkCsv] = useState('');

  // Loan modal
  const [loanBook, setLoanBook] = useState<LibraryBook | null>(null);
  const [loanStudentId, setLoanStudentId] = useState('');
  const [loanDays, setLoanDays] = useState('14');

  // QR modal
  const [qrBook, setQrBook] = useState<LibraryBook | null>(null);

  const today = todayIso();

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return state.libraryBooks;
    return state.libraryBooks.filter(
      (b) =>
        b.title.toLocaleLowerCase('tr-TR').includes(q) ||
        b.author.toLocaleLowerCase('tr-TR').includes(q) ||
        b.isbn.toLocaleLowerCase('tr-TR').includes(q) ||
        b.shelf.toLocaleLowerCase('tr-TR').includes(q) ||
        b.category.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [state.libraryBooks, query]);

  const activeLoans = useMemo(
    () => state.libraryLoans.filter((l) => !l.returnedAt),
    [state.libraryLoans]
  );
  const overdueLoans = useMemo(
    () => activeLoans.filter((l) => l.dueDate < today),
    [activeLoans, today]
  );

  const topReaders = useMemo(() => {
    const classCounts = new Map<string, number>();
    const stuCounts = new Map<string, { name: string; className: string; count: number }>();
    for (const l of state.libraryLoans) {
      classCounts.set(l.className, (classCounts.get(l.className) || 0) + 1);
      const cur = stuCounts.get(l.studentId) || { name: l.studentName, className: l.className, count: 0 };
      cur.count += 1;
      stuCounts.set(l.studentId, cur);
    }
    return {
      classes: Array.from(classCounts.entries())
        .map(([className, count]) => ({ className, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      students: Array.from(stuCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    };
  }, [state.libraryLoans]);

  if (!currentUser) return null;

  const canManage =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher' ||
    hasPermission(currentUser, 'library_manage', state.rolePermissions);

  const totalCopies = state.libraryBooks.reduce((s, b) => s + b.copiesTotal, 0);
  const availableCopies = state.libraryBooks.reduce((s, b) => s + b.copiesAvailable, 0);
  const availabilityPct = totalCopies > 0 ? (availableCopies / totalCopies) * 100 : 100;
  const onTimePct =
    activeLoans.length > 0 ? ((activeLoans.length - overdueLoans.length) / activeLoans.length) * 100 : 100;

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkCsv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const books = lines
      .map((line) => {
        const [title, author, isbn, category, shelf, copies] = line.split(/[;\t,]/).map((s) => s.trim());
        if (!title) return null;
        return {
          title,
          author: author || 'Belirtilmedi',
          isbn: isbn || undefined,
          category: category || 'Roman / Hikaye',
          shelf: shelf || 'A-1',
          copiesTotal: Number(copies) || 1,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (books.length === 0) {
      notify('Satır bulunamadı', 'Format: Kitap Adı;Yazar;ISBN;Kategori;Raf;Adet', 'normal', 'warning');
      return;
    }
    await runEcosystemAction(() => apiClient.addLibraryBooks(books), {
      title: `${books.length} Kitap Kütüphaneye Eklendi`,
    });
    setBulkCsv('');
    setBulkOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BookOpen className="w-5 h-5" />}
        title="Okul Kütüphanesi"
        subtitle="ISBN ve QR destekli kitap kataloğu, 14 günlük ödünç-iade takibi ve sınıf okuma sıralaması."
        badge={<GlassBadge variant="lime">{totalCopies} Kopya</GlassBadge>}
        actions={
          canManage ? (
            <>
              <GlassButton size="sm" variant="secondary" onClick={() => setBulkOpen(true)}>
                <Upload className="w-3.5 h-3.5" />
                Toplu Excel/CSV
              </GlassButton>
              <GlassButton size="sm" variant="primary" onClick={() => setAddOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Kitap Ekle
              </GlassButton>
            </>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Katalog / Kopya"
          value={state.libraryBooks.length}
          hint={`Toplam ${totalCopies} adet kitap`}
          icon={<BookOpen className="w-4 h-4" />}
          tone="default"
        />
        <StatCard
          label="Rafta Müsait"
          value={availableCopies}
          hint={`%${Math.round(availabilityPct)} erişilebilir`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="success"
        />
        <StatCard
          label="Aktif Ödünç"
          value={activeLoans.length}
          hint="Öğrencide okunan kitap"
          icon={<Award className="w-4 h-4" />}
          tone="accent"
        />
        <StatCard
          label="Süresi Geçen İade"
          value={overdueLoans.length}
          hint={overdueLoans.length > 0 ? 'Hatırlatma gerekiyor' : 'Tüm iadeler zamanında'}
          icon={<AlertTriangle className="w-4 h-4" />}
          tone={overdueLoans.length > 0 ? 'danger' : 'info'}
        />
      </div>

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'catalog', label: 'Kitap Kataloğu (ISBN/QR)', badge: state.libraryBooks.length },
          { id: 'loans', label: 'Ödünç & İade Takibi', badge: activeLoans.length },
          { id: 'stats', label: 'En Çok Okuyanlar' },
        ]}
      />

      {tab === 'catalog' && (
        <div className="space-y-3">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Kitap adı, yazar, ISBN barkod veya raf ara..."
              className={`${inputClass} pl-10`}
            />
          </div>

          {filteredBooks.length === 0 ? (
            <EmptyState
              illustration="books"
              title="Kütüphane kataloğunda kitap yok"
              description="Turgut Özal Ortaokulu 3.501 kitaplık kütüphane envanterini tek tek veya CSV/Excel ile toplu olarak ekleyebilirsiniz."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredBooks.map((book) => (
                <GlassCard key={book.id} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <GlassBadge variant={book.copiesAvailable > 0 ? 'success' : 'warning'}>
                        Rafta: {book.copiesAvailable} / {book.copiesTotal}
                      </GlassBadge>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">Raf {book.shelf}</span>
                    </div>
                    <h4 className="text-sm font-extrabold mt-2">{book.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)]">{book.author}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <GlassBadge variant="outline">{book.category}</GlassBadge>
                      <GlassBadge variant="default">ISBN: {book.isbn}</GlassBadge>
                    </div>
                  </div>
                  {canManage && (
                    <div className="pt-2.5 border-t border-[var(--border-glass)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Kitap QR Etiketi"
                          onClick={() => setQrBook(book)}
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        </button>
                        <button
                          type="button"
                          title="Kitabı Sil"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Kitabı Kaldır',
                              message: `"${book.title}" envanterden silinsin mi?`,
                              confirmLabel: 'Sil',
                              danger: true,
                            });
                            if (ok) {
                              await runEcosystemAction(() => apiClient.deleteLibraryBook(book.id), {
                                title: 'Kitap Silindi',
                              });
                            }
                          }}
                          className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <GlassButton
                        size="sm"
                        variant="primary"
                        disabled={book.copiesAvailable <= 0}
                        onClick={() => {
                          setLoanBook(book);
                          setLoanStudentId(state.students[0]?.id || '');
                        }}
                      >
                        Ödünç Ver
                      </GlassButton>
                    </div>
                  )}
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'loans' && (
        <GlassCard className="space-y-3">
          <h3 className="text-sm font-bold">Ödünç Verilen Kitaplar (14 Günlük Süre Takibi)</h3>
          {state.libraryLoans.length === 0 ? (
            <EmptyState
              illustration="books"
              title="Henüz ödünç kaydı yok"
              description="Kitap kataloğundan bir kitabı seçip öğrenciye 14 günlük ödünç verebilirsiniz."
            />
          ) : (
            <div className="space-y-2">
              {state.libraryLoans.map((loan) => {
                const isOverdue = !loan.returnedAt && loan.dueDate < today;
                return (
                  <div
                    key={loan.id}
                    className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isOverdue
                        ? 'bg-[var(--semantic-danger-bg)] border-[var(--semantic-danger-border)]'
                        : 'glass-pill border-[var(--border-glass)]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold">{loan.bookTitle}</span>
                        {loan.returnedAt ? (
                          <GlassBadge variant="success">İade Alındı</GlassBadge>
                        ) : isOverdue ? (
                          <GlassBadge variant="danger">
                            <AlertTriangle className="w-3 h-3" /> Süresi Geçti ({loan.dueDate})
                          </GlassBadge>
                        ) : (
                          <GlassBadge variant="info">Son İade: {loan.dueDate}</GlassBadge>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        Öğrenci: <strong>{loan.studentName}</strong> ({loan.className} • No: {loan.studentNo}) • Veren: {loan.issuedByName}
                      </p>
                    </div>
                    {!loan.returnedAt && canManage && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.returnLibraryLoan(loan.id), {
                            title: 'Kitap İade Alındı',
                            description: `${loan.bookTitle} rafa geri eklendi.`,
                          })
                        }
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        İade Al
                      </GlassButton>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      )}

      {tab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <GlassCard>
              <ProgressRing
                value={availabilityPct}
                label="Kütüphane Raf Doluluk Oranı"
                sublabel={`${availableCopies} / ${totalCopies} kopya şu an ödünç verilmeye hazır.`}
              />
            </GlassCard>
            <GlassCard>
              <ProgressRing
                value={onTimePct}
                label="Zamanında İade Disiplini"
                sublabel={
                  overdueLoans.length === 0
                    ? 'Süresi geçmiş hiçbir kitap bulunmuyor.'
                    : `${overdueLoans.length} kitabın iade süresi doldu.`
                }
              />
            </GlassCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <GlassCard className="space-y-3">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                En Çok Kitap Okuyan Sınıflar
              </h3>
              {topReaders.classes.length === 0 ? (
                <EmptyState
                  illustration="books"
                  title="Henüz okuma verisi oluşmadı"
                  description="Kitap ödünç verildikçe şube okuma sıralaması otomatik grafikle görünür."
                />
              ) : (
                <div className="space-y-2.5">
                  {topReaders.classes.map((c, idx) => {
                    const maxCount = Math.max(1, topReaders.classes[0]?.count || 1);
                    const pct = Math.max(12, Math.round((c.count / maxCount) * 100));
                    return (
                      <div key={c.className} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold">
                            {idx + 1}. {c.className}
                          </span>
                          <GlassBadge variant={idx === 0 ? 'lime' : 'outline'}>
                            {c.count} Kitap
                          </GlassBadge>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full rounded-full bg-[var(--accent-color)]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassCard>
            <GlassCard className="space-y-3">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--accent-ink)]" />
                En Çok Kitap Okuyan Öğrenciler
              </h3>
              {topReaders.students.length === 0 ? (
                <EmptyState
                  illustration="students"
                  title="Henüz öğrenci verisi yok"
                  description="Öğrenciler kitap ödünç aldıkça en çok okuyanlar listesi burada sıralanır."
                />
              ) : (
                <div className="space-y-2">
                  {topReaders.students.map((s, idx) => (
                    <div
                      key={`${s.name}-${idx}`}
                      className="p-2.5 rounded-xl glass-pill flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-amber-400 text-black'
                              : 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate">
                          <strong>{s.name}</strong>{' '}
                          <span className="text-[var(--text-muted)]">({s.className})</span>
                        </span>
                      </span>
                      <GlassBadge variant="info">{s.count} Kitap</GlassBadge>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>
        </div>
      )}

      {/* ADD BOOK MODAL */}
      <GlassModal open={addOpen} onClose={() => setAddOpen(false)} title="Kütüphaneye Kitap Ekle">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!bTitle.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.addLibraryBooks([
                  {
                    title: bTitle.trim(),
                    author: bAuthor.trim() || 'Belirtilmedi',
                    isbn: bIsbn.trim() || undefined,
                    category: bCategory.trim(),
                    shelf: bShelf.trim(),
                    copiesTotal: Number(bCopies) || 1,
                  },
                ]),
              { title: 'Kitap Eklendi' }
            );
            setBTitle('');
            setBAuthor('');
            setBIsbn('');
            setAddOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Kitap Adı</label>
            <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Örn: Küçük Prens" className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Yazar</label>
              <input value={bAuthor} onChange={(e) => setBAuthor(e.target.value)} placeholder="Antoine de Saint-Exupéry" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>ISBN / Barkod (Boş bırakılabilir)</label>
              <input value={bIsbn} onChange={(e) => setBIsbn(e.target.value)} placeholder="9789750738609" className={inputClass} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Kategori</label>
              <input value={bCategory} onChange={(e) => setBCategory(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Raf</label>
              <input value={bShelf} onChange={(e) => setBShelf(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Adet</label>
              <input type="number" min={1} value={bCopies} onChange={(e) => setBCopies(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setAddOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* BULK IMPORT MODAL */}
      <GlassModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Toplu Kitap Aktarımı (CSV / Excel)"
        subtitle="Her satıra: Kitap Adı;Yazar;ISBN;Kategori;Raf;Adet"
      >
        <form onSubmit={handleBulkImport} className="space-y-3">
          <textarea
            rows={6}
            value={bulkCsv}
            onChange={(e) => setBulkCsv(e.target.value)}
            placeholder={'Küçük Prens;Antoine de Saint-Exupéry;9789750738609;Dünya Klasikleri;A-1;3\nKaşağı;Ömer Seyfettin;9789751021234;Türk Edebiyatı;B-2;2'}
            className={`${inputClass} font-mono`}
          />
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setBulkOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Toplu Ekle</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* LOAN BOOK MODAL */}
      <GlassModal
        open={Boolean(loanBook)}
        onClose={() => setLoanBook(null)}
        title="Öğrenciye Kitap Ödünç Ver"
        subtitle={loanBook ? `${loanBook.title} (${loanBook.isbn})` : ''}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!loanBook || !loanStudentId) return;
            await runEcosystemAction(
              () =>
                apiClient.createLibraryLoan({
                  bookId: loanBook.id,
                  studentId: loanStudentId,
                  dueDays: Number(loanDays) || 14,
                }),
              { title: 'Kitap Ödünç Verildi' }
            );
            setLoanBook(null);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Öğrenci Seçin</label>
            <select
              required
              value={loanStudentId}
              onChange={(e) => setLoanStudentId(e.target.value)}
              className={inputClass}
            >
              <option value="">Öğrenci seçin...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • #{s.studentNo} {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Ödünç Süresi (Gün)</label>
            <input
              type="number"
              min={1}
              max={60}
              value={loanDays}
              onChange={(e) => setLoanDays(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setLoanBook(null)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary" disabled={!loanStudentId}>Ödünç Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      <QrActionModal
        open={Boolean(qrBook)}
        onClose={() => setQrBook(null)}
        initialMode="generate"
        kind="library_book"
        targetId={qrBook?.id}
        persistent
        defaultLabel={qrBook ? `Kitap: ${qrBook.title} (${qrBook.isbn})` : ''}
      />
    </div>
  );
};
