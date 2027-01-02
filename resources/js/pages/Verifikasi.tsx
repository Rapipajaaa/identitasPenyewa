import React, { useEffect, useRef, useState } from 'react';
import ravLogo from '../assets/LOGO.png';

type OccupationType = 'worker' | 'student';
type DocKey = 'ktp' | 'sim_a' | 'work_id';

interface FormState {
    name: string;
    phone: string;
    email: string;
    origin_address: string;
    current_address: string;
    residence_status: string;
    residence_duration: string;
    occupation_type: OccupationType;
    organization_name: string;
    organization_address: string;
    emergency_contact_name: string;
    emergency_contact_address: string;
    emergency_contact_relation: string;
    emergency_contact_phone: string;
    instagram_handle: string;
    linkedin_url: string;
    referral_source: string;
    planned_unit: string;
    planned_start_date: string;
    planned_end_date: string;
    planned_usage_area: string;
    consent_agreed: boolean;
}

interface DocFiles {
    ktp: File | null;
    sim_a: File | null;
    work_id: File | null;
}

interface DocPreviews {
    ktp: string | null;
    sim_a: string | null;
    work_id: string | null;
}

interface DocProcessing {
    ktp: boolean;
    sim_a: boolean;
    work_id: boolean;
}

interface SubmissionSummary {
    name: string;
    planned_unit: string;
    planned_start_date: string;
    planned_end_date: string;
}

const INITIAL_FORM: FormState = {
    name: '',
    phone: '',
    email: '',
    origin_address: '',
    current_address: '',
    residence_status: 'Milik Sendiri',
    residence_duration: '',
    occupation_type: 'worker',
    organization_name: '',
    organization_address: '',
    emergency_contact_name: '',
    emergency_contact_address: '',
    emergency_contact_relation: '',
    emergency_contact_phone: '',
    instagram_handle: '',
    linkedin_url: '',
    referral_source: 'Instagram',
    planned_unit: '',
    planned_start_date: '',
    planned_end_date: '',
    planned_usage_area: '',
    consent_agreed: false,
};

const MAX_BYTES = 2.8 * 1024 * 1024; // Target aman di bawah batas bucket 3 MB

const AREA_QUICK_CHIPS = ['Jabodetabek', 'Dalam Kota Jakarta', 'Bandung / Puncak', 'Luar Kota'];

const INPUT_CLASS =
    'min-h-[46px] w-full rounded-xl border border-stone-border bg-canvas-subtle/60 px-3.5 py-2.5 text-[16px] text-ink placeholder:text-ink-muted/75 transition focus:border-forest focus:bg-surface focus:outline-none focus:ring-3 focus:ring-forest/15 sm:text-sm';

const TEXTAREA_CLASS =
    'min-h-[84px] w-full resize-y rounded-xl border border-stone-border bg-canvas-subtle/60 px-3.5 py-2.5 text-[16px] leading-relaxed text-ink placeholder:text-ink-muted/75 transition focus:border-forest focus:bg-surface focus:outline-none focus:ring-3 focus:ring-forest/15 sm:text-sm';

const LABEL_CLASS = 'mb-1.5 block text-[13px] font-medium text-ink';

const CARD_CLASS =
    'rounded-2xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(24,24,20,0.04)] sm:p-7';

function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function calculateDurationDays(start: string, end: string): number | null {
    if (!start || !end) return null;
    const [sy, sm, sd] = start.split('-').map(Number);
    const [ey, em, ed] = end.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return null;
    const diffMs = Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd);
    if (diffMs < 0) return null;
    return Math.round(diffMs / 86_400_000) + 1;
}

function formatDateId(value: string): string {
    if (!value) return '-';
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return value;
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));
}

async function compressImage(file: File): Promise<File> {
    if (!file.type.startsWith('image/')) {
        throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
    }

    const bitmap = await createImageBitmap(file);
    try {
        const maxDim = 1600;
        let { width, height } = bitmap;

        if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');
        ctx.drawImage(bitmap, 0, 0, width, height);

        let quality = 0.82;
        let blob: Blob | null = null;

        while (quality >= 0.45) {
            blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
            if (blob && blob.size <= MAX_BYTES) break;
            quality -= 0.1;
        }

        if (!blob || blob.size > MAX_BYTES) {
            throw new Error(
                'Ukuran gambar masih terlalu besar (> 3 MB). Coba foto ulang dengan jarak sedikit lebih jauh.',
            );
        }

        const baseName = file.name.replace(/\.[^.]+$/, '');
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
    } finally {
        bitmap.close();
    }
}

function SectionHeading({ step, title, subtitle }: { step: number; title: string; subtitle?: string }) {
    return (
        <div className="mb-5 flex items-start gap-3 border-b border-stone-border pb-3.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage text-xs font-semibold tabular-nums text-sage-ink">
                {step}
            </span>
            <div>
                <h2 className="font-serif text-[20px] font-medium leading-snug text-ink sm:text-[22px]">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-ink-muted sm:text-[13px]">{subtitle}</p>}
            </div>
        </div>
    );
}

function RequiredMark() {
    return <span className="ml-0.5 text-rose-600">*</span>;
}

export default function Verifikasi() {
    const [form, setForm] = useState<FormState>(INITIAL_FORM);
    const [files, setFiles] = useState<DocFiles>({ ktp: null, sim_a: null, work_id: null });
    const [previews, setPreviews] = useState<DocPreviews>({ ktp: null, sim_a: null, work_id: null });
    const [processing, setProcessing] = useState<DocProcessing>({
        ktp: false,
        sim_a: false,
        work_id: false,
    });
    const [sameAsOrigin, setSameAsOrigin] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [lastSummary, setLastSummary] = useState<SubmissionSummary | null>(null);
    const [submittedSuccess, setSubmittedSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const errorRef = useRef<HTMLDivElement | null>(null);
    const fileInputRefs = useRef<Record<DocKey, HTMLInputElement | null>>({
        ktp: null,
        sim_a: null,
        work_id: null,
    });
    const cameraInputRefs = useRef<Record<DocKey, HTMLInputElement | null>>({
        ktp: null,
        sim_a: null,
        work_id: null,
    });
    const previewsRef = useRef<DocPreviews>(previews);

    useEffect(() => {
        document.title = 'Verifikasi Identitas Penyewa — RAV Car Rental';
    }, []);

    useEffect(() => {
        previewsRef.current = previews;
    }, [previews]);

    useEffect(() => {
        return () => {
            Object.values(previewsRef.current).forEach((url) => {
                if (url) URL.revokeObjectURL(url);
            });
        };
    }, []);

    useEffect(() => {
        if (errorMsg) {
            errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [errorMsg]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            setForm((prev) => ({ ...prev, [name]: checked }));
            return;
        }

        if (name === 'origin_address') {
            setForm((prev) => ({
                ...prev,
                origin_address: value,
                ...(sameAsOrigin ? { current_address: value } : {}),
            }));
            return;
        }

        if (name === 'current_address' && sameAsOrigin) {
            setSameAsOrigin(false);
        }

        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleToggleSameAddress = (e: React.ChangeEvent<HTMLInputElement>) => {
        const checked = e.target.checked;
        setSameAsOrigin(checked);
        if (checked) {
            setForm((prev) => ({ ...prev, current_address: prev.origin_address }));
        }
    };

    const clearInputRefs = (key: DocKey) => {
        const fileInput = fileInputRefs.current[key];
        if (fileInput) fileInput.value = '';
        const cameraInput = cameraInputRefs.current[key];
        if (cameraInput) cameraInput.value = '';
    };

    const clearDoc = (key: DocKey) => {
        const oldUrl = previews[key];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        setFiles((prev) => ({ ...prev, [key]: null }));
        setPreviews((prev) => ({ ...prev, [key]: null }));
        clearInputRefs(key);
    };

    const handleFileChange = async (key: DocKey, e: React.ChangeEvent<HTMLInputElement>) => {
        setErrorMsg(null);
        const raw = e.target.files?.[0];
        if (!raw) {
            return;
        }

        setProcessing((prev) => ({ ...prev, [key]: true }));
        try {
            const compressed = await compressImage(raw);
            const oldUrl = previews[key];
            if (oldUrl) URL.revokeObjectURL(oldUrl);

            setFiles((prev) => ({ ...prev, [key]: compressed }));
            setPreviews((prev) => ({ ...prev, [key]: URL.createObjectURL(compressed) }));
            clearInputRefs(key);
        } catch (err) {
            clearDoc(key);
            setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.');
        } finally {
            setProcessing((prev) => ({ ...prev, [key]: false }));
        }
    };

    const resetForm = () => {
        Object.values(previews).forEach((url) => {
            if (url) URL.revokeObjectURL(url);
        });
        setForm(INITIAL_FORM);
        setSameAsOrigin(false);
        setFiles({ ktp: null, sim_a: null, work_id: null });
        setPreviews({ ktp: null, sim_a: null, work_id: null });
        (['ktp', 'sim_a', 'work_id'] as DocKey[]).forEach((key) => {
            clearInputRefs(key);
        });
        setErrorMsg(null);
        setStatusMsg(null);
        setLastSummary(null);
        setSubmittedSuccess(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const isProcessingAny = processing.ktp || processing.sim_a || processing.work_id;
    const uploadedCount = Number(Boolean(files.ktp)) + Number(Boolean(files.sim_a)) + Number(Boolean(files.work_id));
    const estimatedDays = calculateDurationDays(form.planned_start_date, form.planned_end_date);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg(null);
        setStatusMsg(null);

        if (!form.instagram_handle.trim() && !form.linkedin_url.trim()) {
            setErrorMsg('Minimal isi salah satu media sosial: Instagram atau LinkedIn.');
            return;
        }
        if (form.planned_end_date < form.planned_start_date) {
            setErrorMsg('Tanggal selesai sewa tidak boleh lebih awal dari tanggal mulai.');
            return;
        }
        if (isProcessingAny) {
            setErrorMsg('Mohon tunggu sebentar hingga proses kompresi foto selesai.');
            return;
        }
        if (!files.ktp || !files.sim_a || !files.work_id) {
            setErrorMsg('Ketiga dokumen (KTP, SIM A, dan ID Kerja / KTM) wajib diunggah.');
            return;
        }
        if (!form.consent_agreed) {
            setErrorMsg('Anda wajib menyetujui pernyataan penyimpanan data verifikasi.');
            return;
        }

        setSubmitting(true);
        try {
            const body = new FormData();
            Object.entries(form).forEach(([k, v]) => body.append(k, String(v)));
            body.append('ktp_file', files.ktp);
            body.append('sim_a_file', files.sim_a);
            body.append('work_id_file', files.work_id);

            const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
            const xsrfToken = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';

            const res = await fetch('/verifikasi', {
                method: 'POST',
                body,
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    ...(xsrfToken ? { 'X-XSRF-TOKEN': xsrfToken } : {}),
                },
            });

            const data = await res.json().catch(() => null);

            if (!res.ok) {
                const msg =
                    data?.message ||
                    (data?.errors ? Object.values(data.errors).flat().join(' ') : null) ||
                    `Gagal mengirim data (HTTP ${res.status}).`;
                throw new Error(msg);
            }

            setLastSummary({
                name: form.name,
                planned_unit: form.planned_unit,
                planned_start_date: form.planned_start_date,
                planned_end_date: form.planned_end_date,
            });

            Object.values(previews).forEach((url) => {
                if (url) URL.revokeObjectURL(url);
            });
            setForm(INITIAL_FORM);
            setSameAsOrigin(false);
            setFiles({ ktp: null, sim_a: null, work_id: null });
            setPreviews({ ktp: null, sim_a: null, work_id: null });
            (['ktp', 'sim_a', 'work_id'] as DocKey[]).forEach((key) => {
                clearInputRefs(key);
            });

            setStatusMsg(
                data?.message || 'Data verifikasi berhasil dikirim! Tim RAV Car Rental akan segera memprosesnya.',
            );
            setSubmittedSuccess(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            console.error(err);
            setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim data.');
        } finally {
            setSubmitting(false);
        }
    };

    const renderUploadField = (key: DocKey, label: string, hint: string) => {
        const file = files[key];
        const preview = previews[key];
        const busy = processing[key];

        return (
            <div
                className={`rounded-2xl border p-4 transition ${
                    file
                        ? 'border-solid border-forest/35 bg-sage/25'
                        : 'border-dashed border-stone-border bg-canvas-subtle/70'
                }`}
            >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-ink">
                        {label}
                        <RequiredMark />
                    </span>
                    {busy ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11.5px] font-medium text-amber-800">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />
                            Mengompres...
                        </span>
                    ) : file ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums text-emerald-800">
                            <svg
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.9}
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                            >
                                <path d="M3.5 8.5L6.5 11.5L12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            Siap • {formatFileSize(file.size)}
                        </span>
                    ) : (
                        <span className="inline-flex items-center rounded-full bg-sand px-2.5 py-0.5 text-[11.5px] font-medium text-ink-muted">
                            Belum diunggah
                        </span>
                    )}
                </div>

                {/* Hidden dual inputs: rear camera & photo gallery */}
                <input
                    id={`doc-${key}-camera`}
                    ref={(el) => {
                        cameraInputRefs.current[key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFileChange(key, e)}
                />
                <input
                    id={`doc-${key}`}
                    ref={(el) => {
                        fileInputRefs.current[key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(key, e)}
                />

                {!file && (
                    <>
                        <p className="mb-3 text-xs leading-relaxed text-ink-muted">{hint}</p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => cameraInputRefs.current[key]?.click()}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-sage px-4 text-[13.5px] font-medium text-sage-ink transition hover:bg-forest/15 active:scale-[0.99] disabled:opacity-60"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.75}
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M4 8.5A2.5 2.5 0 016.5 6h2l1.2-2h4.6l1.2 2h2A2.5 2.5 0 0120 8.5v9A2.5 2.5 0 0117.5 20h-11A2.5 2.5 0 014 17.5v-9z"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <circle cx="12" cy="13" r="3.5" />
                                </svg>
                                Ambil Foto
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => fileInputRefs.current[key]?.click()}
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-stone-border bg-surface px-4 text-[13.5px] font-medium text-ink transition hover:bg-sand/60 active:scale-[0.99] disabled:opacity-60"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.75}
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                >
                                    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
                                    <circle cx="9" cy="10" r="1.5" />
                                    <path
                                        d="M20.5 15.5l-4.5-4.5-6 6-2.5-2.5L3.5 18"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                                Pilih Galeri
                            </button>
                        </div>
                    </>
                )}

                {file && preview && (
                    <div className="space-y-3">
                        <div className="overflow-hidden rounded-xl border border-stone-border bg-surface p-1.5">
                            <img
                                src={preview}
                                alt={`Pratinjau ${label}`}
                                className="mx-auto max-h-56 w-full rounded-lg object-contain"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => fileInputRefs.current[key]?.click()}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-stone-border bg-surface px-4 text-[13px] font-medium text-ink transition hover:bg-sand/60 disabled:opacity-60"
                            >
                                Ganti Foto
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => clearDoc(key)}
                                className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-rose-50 px-4 text-[13px] font-medium text-rose-800 transition hover:bg-rose-100 disabled:opacity-60"
                            >
                                Hapus
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-canvas px-4 pt-5 pb-14 text-ink sm:px-6 sm:py-10">
            <div className="mx-auto max-w-[680px]">
                {/* Editorial Header Card */}
                <header className="mb-4 overflow-hidden rounded-2xl border border-stone-border bg-surface shadow-[0_1px_2px_rgba(24,24,20,0.04)] sm:mb-5">
                    <div className="flex items-center justify-between gap-3 border-b border-stone-border/80 px-5 py-4 sm:px-7">
                        <div className="w-[144px] overflow-hidden sm:w-[168px]">
                            <img
                                src={ravLogo}
                                alt="RAV — PT. Raya Asta Vahana"
                                className="-my-[13%] block h-auto w-full mix-blend-multiply"
                            />
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sage px-3 py-1 text-xs font-medium text-sage-ink">
                            <span className="h-1.5 w-1.5 rounded-full bg-forest" />
                            Portal Resmi
                        </span>
                    </div>
                    <div className="px-5 py-5 sm:px-7 sm:py-6">
                        <div className="mb-1.5 text-xs font-medium text-ink-muted">
                            RAV Car Rental <span className="mx-1 text-stone-400">›</span> Pra-Booking
                        </div>
                        <h1 className="font-serif text-[27px] font-medium leading-tight tracking-[-0.015em] text-ink sm:text-[32px]">
                            Verifikasi Identitas Penyewa
                        </h1>
                        <p className="mt-2 max-w-[540px] text-sm leading-relaxed text-ink-secondary">
                            Lengkapi data identitas, rencana sewa, dan unggah dokumen langsung dari HP Anda untuk proses
                            validasi sebelum konfirmasi unit.
                        </p>
                        {!submittedSuccess && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center rounded-full bg-sand px-3 py-1 text-xs font-medium tabular-nums text-ink-secondary">
                                    6 Bagian
                                </span>
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums transition ${
                                        uploadedCount === 3 ? 'bg-sage text-sage-ink' : 'bg-amber-50 text-amber-800'
                                    }`}
                                >
                                    Dokumen {uploadedCount}/3
                                </span>
                            </div>
                        )}
                    </div>
                </header>

                {submittedSuccess ? (
                    <section className={`${CARD_CLASS} py-10 text-center sm:py-12`}>
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sage text-sage-ink">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                className="h-7 w-7"
                                aria-hidden="true"
                            >
                                <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                        <h2 className="font-serif text-[26px] font-medium leading-tight text-ink sm:text-[28px]">
                            Pengajuan Verifikasi Terkirim
                        </h2>
                        <p className="mx-auto mt-2.5 max-w-[460px] text-sm leading-relaxed text-ink-secondary">
                            {statusMsg ||
                                'Data verifikasi berhasil dikirim! Tim RAV Car Rental akan segera memprosesnya.'}
                        </p>

                        {lastSummary && (
                            <div className="mx-auto mt-6 max-w-[420px] rounded-xl border border-stone-border bg-canvas-subtle p-4 text-left">
                                <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                                    Ringkasan Pengajuan
                                </div>
                                <dl className="space-y-2 text-[13px]">
                                    <div className="flex items-start justify-between gap-4">
                                        <dt className="text-ink-muted">Nama Penyewa</dt>
                                        <dd className="text-right font-medium text-ink">{lastSummary.name}</dd>
                                    </div>
                                    <div className="flex items-start justify-between gap-4">
                                        <dt className="text-ink-muted">Rencana Unit</dt>
                                        <dd className="text-right font-medium text-ink">{lastSummary.planned_unit}</dd>
                                    </div>
                                    <div className="flex items-start justify-between gap-4">
                                        <dt className="text-ink-muted">Tanggal Sewa</dt>
                                        <dd className="text-right font-medium tabular-nums text-ink">
                                            {formatDateId(lastSummary.planned_start_date)} –{' '}
                                            {formatDateId(lastSummary.planned_end_date)}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={resetForm}
                            className="mt-7 inline-flex min-h-[46px] items-center justify-center rounded-full border border-stone-border bg-surface px-6 text-sm font-semibold text-ink transition hover:bg-sand/60"
                        >
                            Kirim Data Penyewa Lain
                        </button>
                    </section>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
                        {/* 1. Data Identitas */}
                        <section className={CARD_CLASS}>
                            <SectionHeading
                                step={1}
                                title="Data Identitas Penyewa"
                                subtitle="Pastikan nama dan alamat sesuai dengan KTP yang masih berlaku."
                            />
                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="field-name" className={LABEL_CLASS}>
                                        Nama Lengkap (sesuai KTP)
                                        <RequiredMark />
                                    </label>
                                    <input
                                        id="field-name"
                                        name="name"
                                        autoComplete="name"
                                        placeholder="Masukkan nama lengkap sesuai KTP"
                                        value={form.name}
                                        onChange={handleChange}
                                        required
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="field-phone" className={LABEL_CLASS}>
                                            No. HP / WhatsApp
                                            <RequiredMark />
                                        </label>
                                        <input
                                            id="field-phone"
                                            name="phone"
                                            type="tel"
                                            inputMode="tel"
                                            autoComplete="tel"
                                            placeholder="08xxxxxxxxxx"
                                            value={form.phone}
                                            onChange={handleChange}
                                            required
                                            className={`${INPUT_CLASS} tabular-nums`}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="field-email" className={LABEL_CLASS}>
                                            Email Aktif
                                            <RequiredMark />
                                        </label>
                                        <input
                                            id="field-email"
                                            name="email"
                                            type="email"
                                            inputMode="email"
                                            autoComplete="email"
                                            placeholder="nama@email.com"
                                            value={form.email}
                                            onChange={handleChange}
                                            required
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="field-origin-address" className={LABEL_CLASS}>
                                        Alamat Asal (sesuai KTP)
                                        <RequiredMark />
                                    </label>
                                    <textarea
                                        id="field-origin-address"
                                        name="origin_address"
                                        rows={2}
                                        placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota"
                                        value={form.origin_address}
                                        onChange={handleChange}
                                        required
                                        className={TEXTAREA_CLASS}
                                    />
                                </div>

                                <div>
                                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                        <label
                                            htmlFor="field-current-address"
                                            className="text-[13px] font-medium text-ink"
                                        >
                                            Alamat Sekarang (Domisili)
                                            <RequiredMark />
                                        </label>
                                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-sand/70 px-3 py-1 text-xs font-medium text-ink-secondary transition hover:bg-sand">
                                            <input
                                                type="checkbox"
                                                checked={sameAsOrigin}
                                                onChange={handleToggleSameAddress}
                                                className="h-3.5 w-3.5 rounded accent-forest"
                                            />
                                            Sama dengan Alamat Asal
                                        </label>
                                    </div>
                                    <textarea
                                        id="field-current-address"
                                        name="current_address"
                                        rows={2}
                                        placeholder="Alamat tempat tinggal saat ini"
                                        value={form.current_address}
                                        onChange={handleChange}
                                        required
                                        className={TEXTAREA_CLASS}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="field-residence-status" className={LABEL_CLASS}>
                                            Status Tempat Tinggal
                                            <RequiredMark />
                                        </label>
                                        <select
                                            id="field-residence-status"
                                            name="residence_status"
                                            value={form.residence_status}
                                            onChange={handleChange}
                                            className={INPUT_CLASS}
                                        >
                                            <option value="Milik Sendiri">Milik Sendiri</option>
                                            <option value="Kontrak">Kontrak</option>
                                            <option value="Kos">Kos</option>
                                            <option value="Ikut Orang Tua/Keluarga">Ikut Orang Tua / Keluarga</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="field-residence-duration" className={LABEL_CLASS}>
                                            Lama Menempati
                                            <RequiredMark />
                                        </label>
                                        <input
                                            id="field-residence-duration"
                                            name="residence_duration"
                                            placeholder="Contoh: 2 tahun 6 bulan"
                                            value={form.residence_duration}
                                            onChange={handleChange}
                                            required
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <span className={LABEL_CLASS}>
                                        Status Pekerjaan
                                        <RequiredMark />
                                    </span>
                                    <div
                                        role="radiogroup"
                                        aria-label="Status Pekerjaan"
                                        className="grid grid-cols-2 gap-1 rounded-full border border-stone-border bg-sand/70 p-1"
                                    >
                                        {(
                                            [
                                                { value: 'worker', label: 'Pekerja' },
                                                { value: 'student', label: 'Mahasiswa' },
                                            ] as const
                                        ).map((option) => {
                                            const active = form.occupation_type === option.value;
                                            return (
                                                <button
                                                    key={option.value}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={active}
                                                    onClick={() =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            occupation_type: option.value,
                                                        }))
                                                    }
                                                    className={`min-h-[40px] rounded-full px-4 text-[13.5px] font-medium transition ${
                                                        active
                                                            ? 'bg-surface text-sage-ink shadow-[0_1px_2px_rgba(24,24,20,0.06)] ring-1 ring-forest/20'
                                                            : 'text-ink-secondary hover:text-ink'
                                                    }`}
                                                >
                                                    {option.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="field-org-name" className={LABEL_CLASS}>
                                        {form.occupation_type === 'student'
                                            ? 'Nama Perguruan Tinggi'
                                            : 'Nama Perusahaan'}
                                        <RequiredMark />
                                    </label>
                                    <input
                                        id="field-org-name"
                                        name="organization_name"
                                        placeholder={
                                            form.occupation_type === 'student'
                                                ? 'Contoh: Universitas Indonesia'
                                                : 'Contoh: PT. Maju Bersama'
                                        }
                                        value={form.organization_name}
                                        onChange={handleChange}
                                        required
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div>
                                    <label htmlFor="field-org-address" className={LABEL_CLASS}>
                                        {form.occupation_type === 'student'
                                            ? 'Alamat Perguruan Tinggi'
                                            : 'Alamat Perusahaan'}
                                        <RequiredMark />
                                    </label>
                                    <textarea
                                        id="field-org-address"
                                        name="organization_address"
                                        rows={2}
                                        placeholder="Alamat lengkap kantor / kampus"
                                        value={form.organization_address}
                                        onChange={handleChange}
                                        required
                                        className={TEXTAREA_CLASS}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* 2. Kontak Darurat */}
                        <section className={CARD_CLASS}>
                            <SectionHeading
                                step={2}
                                title="Kontak Darurat"
                                subtitle="Kerabat terdekat yang dapat dihubungi dalam keadaan darurat."
                            />
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="field-ec-name" className={LABEL_CLASS}>
                                            Nama Kontak Darurat
                                            <RequiredMark />
                                        </label>
                                        <input
                                            id="field-ec-name"
                                            name="emergency_contact_name"
                                            placeholder="Nama lengkap kerabat"
                                            value={form.emergency_contact_name}
                                            onChange={handleChange}
                                            required
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="field-ec-relation" className={LABEL_CLASS}>
                                            Hubungan
                                            <RequiredMark />
                                        </label>
                                        <input
                                            id="field-ec-relation"
                                            name="emergency_contact_relation"
                                            placeholder="Contoh: Orang Tua / Kakak / Pasangan"
                                            value={form.emergency_contact_relation}
                                            onChange={handleChange}
                                            required
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="field-ec-phone" className={LABEL_CLASS}>
                                        No. HP Kontak Darurat
                                        <RequiredMark />
                                    </label>
                                    <input
                                        id="field-ec-phone"
                                        name="emergency_contact_phone"
                                        type="tel"
                                        inputMode="tel"
                                        placeholder="08xxxxxxxxxx"
                                        value={form.emergency_contact_phone}
                                        onChange={handleChange}
                                        required
                                        className={`${INPUT_CLASS} tabular-nums`}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="field-ec-address" className={LABEL_CLASS}>
                                        Alamat Kontak Darurat
                                        <RequiredMark />
                                    </label>
                                    <textarea
                                        id="field-ec-address"
                                        name="emergency_contact_address"
                                        rows={2}
                                        placeholder="Alamat lengkap kontak darurat"
                                        value={form.emergency_contact_address}
                                        onChange={handleChange}
                                        required
                                        className={TEXTAREA_CLASS}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* 3. Media Sosial & Sumber Info */}
                        <section className={CARD_CLASS}>
                            <SectionHeading
                                step={3}
                                title="Media Sosial & Sumber Informasi"
                                subtitle="Isi minimal salah satu akun media sosial aktif Anda."
                            />
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="field-ig" className={LABEL_CLASS}>
                                            Username Instagram
                                        </label>
                                        <input
                                            id="field-ig"
                                            name="instagram_handle"
                                            placeholder="@username"
                                            value={form.instagram_handle}
                                            onChange={handleChange}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="field-linkedin" className={LABEL_CLASS}>
                                            Profil LinkedIn
                                        </label>
                                        <input
                                            id="field-linkedin"
                                            name="linkedin_url"
                                            placeholder="https://linkedin.com/in/..."
                                            value={form.linkedin_url}
                                            onChange={handleChange}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                                <p className="-mt-1.5 text-xs text-ink-muted">
                                    * Minimal isi salah satu antara Instagram atau LinkedIn.
                                </p>
                                <div>
                                    <label htmlFor="field-referral" className={LABEL_CLASS}>
                                        Mengetahui RAV Car Rental dari
                                        <RequiredMark />
                                    </label>
                                    <select
                                        id="field-referral"
                                        name="referral_source"
                                        value={form.referral_source}
                                        onChange={handleChange}
                                        className={INPUT_CLASS}
                                    >
                                        <option value="Instagram">Instagram</option>
                                        <option value="Google Maps / Search">Google Maps / Search</option>
                                        <option value="TikTok">TikTok</option>
                                        <option value="Rekomendasi Teman / Keluarga">
                                            Rekomendasi Teman / Keluarga
                                        </option>
                                        <option value="Lainnya">Lainnya</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* 4. Rencana Sewa */}
                        <section className={CARD_CLASS}>
                            <SectionHeading
                                step={4}
                                title="Rencana Sewa"
                                subtitle="Sebagai referensi awal tim kami (belum mengunci jadwal unit)."
                            />
                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="field-unit" className={LABEL_CLASS}>
                                        Unit yang Direncanakan
                                        <RequiredMark />
                                    </label>
                                    <input
                                        id="field-unit"
                                        name="planned_unit"
                                        placeholder="Contoh: Innova Zenix / Brio / Avanza"
                                        value={form.planned_unit}
                                        onChange={handleChange}
                                        required
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="field-start-date" className={LABEL_CLASS}>
                                                Tanggal Mulai Sewa
                                                <RequiredMark />
                                            </label>
                                            <input
                                                id="field-start-date"
                                                name="planned_start_date"
                                                type="date"
                                                value={form.planned_start_date}
                                                onChange={handleChange}
                                                required
                                                className={`${INPUT_CLASS} tabular-nums`}
                                            />
                                        </div>
                                        <div>
                                            <label htmlFor="field-end-date" className={LABEL_CLASS}>
                                                Tanggal Selesai Sewa
                                                <RequiredMark />
                                            </label>
                                            <input
                                                id="field-end-date"
                                                name="planned_end_date"
                                                type="date"
                                                min={form.planned_start_date || undefined}
                                                value={form.planned_end_date}
                                                onChange={handleChange}
                                                required
                                                className={`${INPUT_CLASS} tabular-nums`}
                                            />
                                        </div>
                                    </div>
                                    {estimatedDays !== null && (
                                        <div className="mt-2.5">
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-1 text-xs font-medium tabular-nums text-sage-ink">
                                                Estimasi {estimatedDays} hari
                                            </span>
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label htmlFor="field-area" className={LABEL_CLASS}>
                                        Area Pemakaian
                                        <RequiredMark />
                                    </label>
                                    <input
                                        id="field-area"
                                        name="planned_usage_area"
                                        placeholder="Contoh: Jabodetabek / Bandung"
                                        value={form.planned_usage_area}
                                        onChange={handleChange}
                                        required
                                        className={INPUT_CLASS}
                                    />
                                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                                        {AREA_QUICK_CHIPS.map((area) => {
                                            const selected = form.planned_usage_area === area;
                                            return (
                                                <button
                                                    key={area}
                                                    type="button"
                                                    onClick={() =>
                                                        setForm((prev) => ({
                                                            ...prev,
                                                            planned_usage_area: area,
                                                        }))
                                                    }
                                                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                                                        selected
                                                            ? 'bg-sage text-sage-ink ring-1 ring-forest/25'
                                                            : 'bg-sand text-ink-secondary hover:bg-stone-border/70 hover:text-ink'
                                                    }`}
                                                >
                                                    {area}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* 5. Unggah Dokumen */}
                        <section className={CARD_CLASS}>
                            <SectionHeading
                                step={5}
                                title="Unggah Dokumen Identitas"
                                subtitle="Foto otomatis dikompres agar ringan & aman di bawah batas 3 MB."
                            />
                            <div className="space-y-3.5">
                                {renderUploadField(
                                    'ktp',
                                    'Foto KTP',
                                    'Pastikan seluruh bagian KTP terlihat jelas, tidak terpotong, dan tidak silau.',
                                )}
                                {renderUploadField(
                                    'sim_a',
                                    'Foto SIM A',
                                    'Gunakan foto SIM A yang masih berlaku dan terbaca jelas.',
                                )}
                                {renderUploadField(
                                    'work_id',
                                    form.occupation_type === 'student'
                                        ? 'Foto Kartu Mahasiswa (KTM)'
                                        : 'Foto ID Card / Identitas Kerja',
                                    form.occupation_type === 'student'
                                        ? 'Pastikan nama dan perguruan tinggi terbaca jelas.'
                                        : 'Pastikan nama dan perusahaan terbaca jelas.',
                                )}
                            </div>
                        </section>

                        {/* 6. Persetujuan */}
                        <section className={CARD_CLASS}>
                            <label className="flex cursor-pointer items-start gap-3.5">
                                <input
                                    type="checkbox"
                                    name="consent_agreed"
                                    checked={form.consent_agreed}
                                    onChange={handleChange}
                                    required
                                    className="mt-0.5 h-5 w-5 shrink-0 rounded accent-forest"
                                />
                                <span className="text-[13.5px] leading-relaxed text-ink-secondary">
                                    Saya menyatakan seluruh data dan dokumen yang saya kirimkan adalah benar, dan saya
                                    menyetujui{' '}
                                    <strong className="font-semibold text-ink">
                                        RAV Car Rental (PT. Raya Asta Vahana)
                                    </strong>{' '}
                                    menyimpan serta menggunakan data tersebut khusus untuk keperluan verifikasi
                                    identitas penyewa.
                                </span>
                            </label>
                        </section>

                        {errorMsg && (
                            <div
                                ref={errorRef}
                                role="alert"
                                className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm leading-relaxed text-rose-800"
                            >
                                <svg
                                    viewBox="0 0 20 20"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.75}
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                >
                                    <circle cx="10" cy="10" r="7.5" />
                                    <path d="M10 6.5v4M10 13.5h.01" strokeLinecap="round" />
                                </svg>
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={submitting || isProcessingAny}
                            className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-forest px-6 text-[15px] font-semibold text-white shadow-[0_1px_2px_rgba(24,24,20,0.08)] transition hover:bg-forest-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
                        >
                            {submitting
                                ? 'Mengirim Data...'
                                : isProcessingAny
                                  ? 'Memproses Foto...'
                                  : 'Kirim Data Verifikasi'}
                        </button>
                    </form>
                )}

                <footer className="mt-8 text-center text-xs leading-relaxed text-ink-muted">
                    <div>
                        &copy; 2026 <strong className="font-semibold text-ink-secondary">PT. Raya Asta Vahana</strong> —
                        RAV Car Rental
                    </div>
                    <div className="mt-0.5">
                        Seluruh dokumen disimpan secara privat khusus untuk keperluan verifikasi penyewa.
                    </div>
                </footer>
            </div>
        </div>
    );
}
