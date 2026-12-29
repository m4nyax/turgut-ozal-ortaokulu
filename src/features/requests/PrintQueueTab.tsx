import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Printer,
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
import { PrintJobRecord } from '@/types';
import { formatRelativeTime } from '@/utils/format';

// ============================================================================
// #17: FOTOKOPİ / YAZILI BASKI KUYRUĞU & A4 KAĞIT / TONER STOK TAKİBİ
// ============================================================================
export const PrintQueueTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction, notify } = useApp();
  const [title, setTitle] = useState('');
  const [className, setClassName] = useState('8-A');
  const [copies, setCopies] = useState('32');
  const [pagesPerCopy, setPagesPerCopy] = useState('2');
  const [duplex, setDuplex] = useState(true);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [fileDataUrl, setFileDataUrl] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const canOperatePrint =
    currentUser?.role === 'principal' ||
    currentUser?.role === 'admin' ||
    (currentUser?.role === 'staff' && currentUser?.staffType === 'memur');

  const handleFile = (file?: File) => {
    if (!file) return;
    if (file.size > 3_500_000) {
      notify('Dosya Boyutu Büyük', 'Lütfen 3.5 MB altında PDF veya belge seçin.', 'normal', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setFileDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.createPrintJob({
            title: title.trim(),
            className: className.trim() || 'Genel',
            copies: Number(copies) || 30,
            pagesPerCopy: Number(pagesPerCopy) || 1,
            duplex,
            fileName,
            fileDataUrl,
          }),
        { title: 'Fotokopi İsteği Kuyruğa Alındı' }
      );
      setTitle('');
      setFileName(undefined);
      setFileDataUrl(undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* A4 Paper / Toner Critical Stock Cards */}
      <GlassCard className="space-y-3">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Package className="w-4 h-4 text-[var(--accent-ink)]" />
            A4 Kağıt, Toner & Tahta Kalemi Sarf Stok Durumu
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Kritik eşik altına düşen sarf malzemeleri kırmızı uyarıyla işaretlenir.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {state.supplyStocks.map((st) => {
            const isLow = st.quantity <= st.minThreshold;
            return (
              <div
                key={st.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                  isLow
                    ? 'bg-[#FF3B30]/10 border-[#FF3B30]/40'
                    : 'glass-pill border-[var(--border-glass)]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">{st.name}</p>
                  <div className="flex items-center gap-1.5 mt-1 tabular-nums">
                    <span className="text-lg font-black">{st.quantity}</span>
                    <span className="text-[11px] text-[var(--text-secondary)]">{st.unit}</span>
                    {isLow && (
                      <GlassBadge variant="danger">
                        <AlertTriangle className="w-3 h-3" /> Kritik (≤{st.minThreshold})
                      </GlassBadge>
                    )}
                  </div>
                </div>
                {canOperatePrint && (
                  <div className="flex items-center gap-1 shrink-0">
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        runEcosystemAction(() =>
                          apiClient.updateSupplyStock(st.id, {
                            quantity: Math.max(0, st.quantity - 1),
                          })
                        )
                      }
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        runEcosystemAction(() =>
                          apiClient.updateSupplyStock(st.id, {
                            quantity: st.quantity + 1,
                          })
                        )
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* New Photocopy Request Form */}
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Printer className="w-4 h-4 text-[var(--accent-ink)]" />
            Fotokopi / Yazılı Baskı Kuyruğuna Gönder
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Yazılı kağıdı veya çalışma yaprağı baskı talebinizi gönderin; memur “Hazır” işaretlediğinde anlık bildirim alın.
          </p>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <div className="md:col-span-4">
            <label className={labelClass}>Baskı Başlığı / Evrak Adı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. 8. Sınıf Fen 1. Yazılı Sınav Kağıdı"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Şube</label>
            <input
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-1">
            <label className={labelClass}>Adet</label>
            <input
              type="number"
              min={1}
              value={copies}
              onChange={(e) => setCopies(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-1">
            <label className={labelClass}>Sayfa</label>
            <input
              type="number"
              min={1}
              value={pagesPerCopy}
              onChange={(e) => setPagesPerCopy(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-4 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={duplex}
                onChange={(e) => setDuplex(e.target.checked)}
                className="accent-[var(--accent-color)]"
              />
              Arkalı-Önlü
            </label>
            <label className="flex-1 min-h-[42px] px-2.5 rounded-2xl glass-pill text-xs font-bold flex items-center justify-center gap-1 cursor-pointer truncate">
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{fileName || 'PDF Ekle'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
            <GlassButton type="submit" variant="primary" disabled={busy}>
              Gönder
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* Queue List */}
      <GlassCard className="space-y-2.5">
        <h3 className="text-sm font-extrabold">Baskı Kuyruğu ({state.printJobs.length})</h3>
        {state.printJobs.length === 0 ? (
          <EmptyState
            icon={<Printer className="w-7 h-7" />}
            title="Fotokopi kuyruğu boş"
            description="Gönderilen yazılı ve çalışma yaprağı baskı işleri burada sıralanır."
          />
        ) : (
          <div className="space-y-2">
            {state.printJobs.map((job) => {
              const sheets = job.duplex
                ? Math.ceil((job.copies * job.pagesPerCopy) / 2)
                : job.copies * job.pagesPerCopy;
              return (
                <div
                  key={job.id}
                  className="p-3 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge
                        variant={
                          job.status === 'Hazır'
                            ? 'success'
                            : job.status === 'Basılıyor'
                            ? 'info'
                            : job.status === 'Teslim Edildi'
                            ? 'default'
                            : 'warning'
                        }
                      >
                        {job.status}
                      </GlassBadge>
                      <span className="text-xs font-extrabold">{job.title}</span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        ({job.className})
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
                      {job.requesterName} • {job.copies} kopya × {job.pagesPerCopy} syf (
                      {job.duplex ? 'Arkalı-Önlü' : 'Tek Yüz'} • ~{sheets} yaprak) •{' '}
                      {formatRelativeTime(job.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {job.fileDataUrl && (
                      <a
                        href={job.fileDataUrl}
                        download={job.fileName || 'baski-dosyasi'}
                        className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-bold hover:underline"
                      >
                        Dosyayı Aç
                      </a>
                    )}
                    {canOperatePrint && job.status !== 'Teslim Edildi' && (
                      <select
                        value={job.status}
                        onChange={(e) =>
                          runEcosystemAction(
                            () =>
                              apiClient.updatePrintJob(job.id, {
                                status: e.target.value as PrintJobRecord['status'],
                              }),
                            {
                              title: `Baskı Durumu: ${e.target.value}`,
                              description:
                                e.target.value === 'Hazır'
                                  ? 'Öğretmene anlık bildirim gönderildi.'
                                  : undefined,
                            }
                          )
                        }
                        className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-bold"
                      >
                        <option value="Sırada">Sırada</option>
                        <option value="Basılıyor">Basılıyor</option>
                        <option value="Hazır">Hazır (Bildir)</option>
                        <option value="Teslim Edildi">Teslim Edildi</option>
                      </select>
                    )}
                    {job.status === 'Hazır' && !canOperatePrint && (
                      <GlassBadge variant="success">
                        <CheckCircle2 className="w-3 h-3" /> Teslim Almaya Hazır
                      </GlassBadge>
                    )}
                    {(canOperatePrint || job.requesterId === currentUser?.id) && (
                      <GlassButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.deletePrintJob(job.id), {
                            title: 'Baskı Kaydı Silindi',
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
    </div>
  );
};
