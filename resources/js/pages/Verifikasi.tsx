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

function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
            blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', quality)
            );
            if (blob && blob.size <= MAX_BYTES) break;
            quality -= 0.1;
        }

        if (!blob || blob.size > MAX_BYTES) {
            throw new Error(
                'Ukuran gambar masih terlalu besar (> 3 MB). Coba foto ulang dengan jarak sedikit lebih jauh.'
            );
        }

        const baseName = file.name.replace(/\.[^.]+$/, '');
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
    } finally {
        bitmap.close();
    }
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
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);
    const [submittedSuccess, setSubmittedSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const errorRef = useRef<HTMLDivElement | null>(null);
    const fileInputRefs = useRef<Record<DocKey, HTMLInputElement | null>>({
        ktp: null,
        sim_a: null,
        work_id: null,
    });
    const previewsRef = useRef<DocPreviews>(previews);

    useEffect(() => {
        document.title = 'Verifikasi Penyewa — RAV Car Rental';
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

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            setForm((prev) => ({ ...prev, [name]: checked }));
        } else {
            setForm((prev) => ({ ...prev, [name]: value }));
        }
    };

    const clearDoc = (key: DocKey) => {
        const oldUrl = previews[key];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        setFiles((prev) => ({ ...prev, [key]: null }));
        setPreviews((prev) => ({ ...prev, [key]: null }));
        const input = fileInputRefs.current[key];
        if (input) input.value = '';
    };

    const handleFileChange = async (key: DocKey, e: React.ChangeEvent<HTMLInputElement>) => {
        setErrorMsg(null);
        const raw = e.target.files?.[0];
        if (!raw) {
            clearDoc(key);
            return;
        }

        setProcessing((prev) => ({ ...prev, [key]: true }));
        try {
            const compressed = await compressImage(raw);
            const oldUrl = previews[key];
            if (oldUrl) URL.revokeObjectURL(oldUrl);

            setFiles((prev) => ({ ...prev, [key]: compressed }));
            setPreviews((prev) => ({ ...prev, [key]: URL.createObjectURL(compressed) }));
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
        setFiles({ ktp: null, sim_a: null, work_id: null });
        setPreviews({ ktp: null, sim_a: null, work_id: null });
        (['ktp', 'sim_a', 'work_id'] as DocKey[]).forEach((key) => {
            const input = fileInputRefs.current[key];
            if (input) input.value = '';
        });
        setErrorMsg(null);
        setStatusMsg(null);
        setSubmittedSuccess(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const isProcessingAny = processing.ktp || processing.sim_a || processing.work_id;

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

            Object.values(previews).forEach((url) => {
                if (url) URL.revokeObjectURL(url);
            });
            setForm(INITIAL_FORM);
            setFiles({ ktp: null, sim_a: null, work_id: null });
            setPreviews({ ktp: null, sim_a: null, work_id: null });
            (['ktp', 'sim_a', 'work_id'] as DocKey[]).forEach((key) => {
                const input = fileInputRefs.current[key];
                if (input) input.value = '';
            });

            setStatusMsg(
                data?.message ||
                    'Data verifikasi berhasil dikirim! Tim RAV Car Rental akan segera memprosesnya.'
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
            <div className={`rav-upload-box ${file ? 'has-file' : ''}`}>
                <div className="rav-upload-head">
                    <label htmlFor={`doc-${key}`} className="rav-upload-label">
                        {label}
                    </label>
                    {file && !busy && (
                        <button
                            type="button"
                            className="rav-link-btn"
                            onClick={() => clearDoc(key)}
                        >
                            Hapus
                        </button>
                    )}
                </div>
                <input
                    id={`doc-${key}`}
                    ref={(el) => {
                        fileInputRefs.current[key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="rav-file-input"
                    onChange={(e) => handleFileChange(key, e)}
                    required={!file}
                />
                {busy && <div className="rav-file-status busy">Mengompres gambar...</div>}
                {!busy && file && (
                    <div className="rav-file-status ok">
                        Siap diunggah • {formatFileSize(file.size)}
                    </div>
                )}
                {!busy && !file && <div className="rav-hint">{hint}</div>}
                {preview && <img src={preview} alt={`Preview ${label}`} className="rav-preview" />}
            </div>
        );
    };

    return (
        <div className="rav-page">
            <style>{`
                .rav-page {
                    min-height: 100vh;
                    background:
                        radial-gradient(circle at top center, rgba(212, 175, 55, 0.12), transparent 42%),
                        linear-gradient(180deg, #eef2f8 0%, #f4f6fa 100%);
                    padding: 24px 14px 48px;
                    font-family: 'Instrument Sans', system-ui, -apple-system, sans-serif;
                    color: #0f172a;
                }
                .rav-wrap {
                    max-width: 700px;
                    margin: 0 auto;
                }
                .rav-header {
                    background: #ffffff;
                    border-radius: 18px;
                    overflow: hidden;
                    margin-bottom: 18px;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 10px 28px rgba(11, 22, 48, 0.08);
                }
                .rav-logo-band {
                    background: #ffffff;
                    padding: 8px 20px 6px;
                    text-align: center;
                }
                .rav-logo-crop {
                    max-width: 340px;
                    margin: 0 auto;
                    overflow: hidden;
                }
                .rav-logo-img {
                    width: 100%;
                    height: auto;
                    display: block;
                    /* Hapus dua baris margin negatif di bawah jika file LOGO.png sudah di-crop pas */
                    margin-top: -11%;
                    margin-bottom: -13%;
                }
                .rav-gold-rule {
                    height: 3px;
                    background: linear-gradient(90deg, #9f7517 0%, #f0cf65 50%, #9f7517 100%);
                }
                .rav-header-body {
                    background: linear-gradient(135deg, #0b1630 0%, #162b56 100%);
                    color: #ffffff;
                    padding: 20px 22px 22px;
                    text-align: center;
                }
                .rav-badge {
                    display: inline-block;
                    padding: 4px 12px;
                    border-radius: 999px;
                    font-size: 11.5px;
                    font-weight: 600;
                    letter-spacing: 0.04em;
                    text-transform: uppercase;
                    color: #f3d673;
                    border: 1px solid rgba(243, 214, 115, 0.45);
                    background: rgba(212, 175, 55, 0.12);
                    margin-bottom: 10px;
                }
                .rav-header-body h1 {
                    margin: 0;
                    font-size: 22px;
                    font-weight: 700;
                    letter-spacing: -0.01em;
                }
                .rav-header-body p {
                    margin: 7px auto 0;
                    max-width: 520px;
                    font-size: 13.5px;
                    line-height: 1.5;
                    color: #cbd5e1;
                }
                .rav-card {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 15px;
                    padding: 22px;
                    margin-bottom: 16px;
                    box-shadow: 0 2px 8px rgba(11, 22, 48, 0.035);
                }
                .rav-section-title {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin: 0 0 16px;
                    padding-bottom: 11px;
                    border-bottom: 1px solid #eef2f6;
                }
                .rav-step-num {
                    width: 26px;
                    height: 26px;
                    border-radius: 50%;
                    background: #0b1630;
                    color: #f3d673;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 13px;
                    font-weight: 700;
                    flex-shrink: 0;
                    border: 1px solid rgba(212, 175, 55, 0.55);
                }
                .rav-section-title h2 {
                    margin: 0;
                    font-size: 16px;
                    font-weight: 700;
                    color: #0b1630;
                }
                .rav-grid { display: grid; gap: 13px; }
                .rav-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 13px; }
                @media (max-width: 560px) {
                    .rav-grid-2 { grid-template-columns: 1fr; }
                    .rav-card { padding: 18px 16px; }
                    .rav-header-body h1 { font-size: 19.5px; }
                }
                .rav-field label {
                    display: block;
                    font-size: 13px;
                    font-weight: 600;
                    margin-bottom: 6px;
                    color: #1e293b;
                }
                .rav-req { color: #b91c1c; }
                .rav-field input,
                .rav-field select,
                .rav-field textarea {
                    width: 100%;
                    box-sizing: border-box;
                    min-height: 44px;
                    padding: 10px 12px;
                    border: 1px solid #cbd5e1;
                    border-radius: 10px;
                    font-size: 14px;
                    font-family: inherit;
                    color: #0f172a;
                    background: #ffffff;
                    transition: border-color 0.15s, box-shadow 0.15s;
                }
                .rav-field textarea {
                    min-height: 76px;
                    resize: vertical;
                }
                @media (max-width: 560px) {
                    .rav-field input,
                    .rav-field select,
                    .rav-field textarea {
                        font-size: 16px;
                    }
                }
                .rav-field input:focus,
                .rav-field select:focus,
                .rav-field textarea:focus {
                    outline: none;
                    border-color: #b8860b;
                    box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.2);
                }
                .rav-upload-box {
                    border: 1.5px dashed #cbd5e1;
                    border-radius: 12px;
                    padding: 13px 14px;
                    background: #f8fafc;
                    transition: border-color 0.15s, background 0.15s;
                }
                .rav-upload-box.has-file {
                    border-style: solid;
                    border-color: #b8860b;
                    background: #fffdf5;
                }
                .rav-upload-head {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    margin-bottom: 8px;
                }
                .rav-upload-label {
                    font-size: 13px;
                    font-weight: 600;
                    color: #0b1630;
                }
                .rav-link-btn {
                    background: none;
                    border: none;
                    padding: 2px 6px;
                    color: #b91c1c;
                    font-size: 12.5px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .rav-file-input {
                    width: 100%;
                    font-size: 13.5px;
                    color: #334155;
                }
                .rav-file-status {
                    margin-top: 7px;
                    font-size: 12.5px;
                    font-weight: 600;
                }
                .rav-file-status.ok { color: #166534; }
                .rav-file-status.busy { color: #92400e; }
                .rav-preview {
                    margin-top: 10px;
                    max-height: 170px;
                    max-width: 100%;
                    border-radius: 9px;
                    border: 1px solid #e2e8f0;
                    display: block;
                    object-fit: contain;
                    background: #ffffff;
                }
                .rav-hint {
                    font-size: 12px;
                    color: #64748b;
                    margin-top: 5px;
                    line-height: 1.45;
                }
                .rav-alert-err {
                    background: #fef2f2;
                    border: 1px solid #fecaca;
                    border-left: 4px solid #dc2626;
                    color: #991b1b;
                    padding: 12px 14px;
                    border-radius: 10px;
                    margin-bottom: 14px;
                    font-size: 13.5px;
                    line-height: 1.45;
                }
                .rav-consent {
                    display: flex;
                    gap: 11px;
                    align-items: flex-start;
                    font-size: 13.2px;
                    line-height: 1.55;
                    color: #334155;
                    cursor: pointer;
                }
                .rav-consent input {
                    margin-top: 3px;
                    width: 18px;
                    height: 18px;
                    flex-shrink: 0;
                    accent-color: #0b1630;
                }
                .rav-btn {
                    width: 100%;
                    min-height: 50px;
                    padding: 13px 20px;
                    border: none;
                    border-bottom: 3px solid #d4af37;
                    border-radius: 12px;
                    background: linear-gradient(135deg, #0b1630 0%, #162b56 100%);
                    color: #ffffff;
                    font-size: 15px;
                    font-weight: 700;
                    letter-spacing: 0.01em;
                    cursor: pointer;
                    box-shadow: 0 6px 16px rgba(11, 22, 48, 0.18);
                    transition: transform 0.12s, opacity 0.15s;
                }
                .rav-btn:hover:not(:disabled) {
                    opacity: 0.96;
                    transform: translateY(-1px);
                }
                .rav-btn:disabled {
                    opacity: 0.6;
                    cursor: not-allowed;
                    transform: none;
                }
                .rav-btn-secondary {
                    margin-top: 16px;
                    padding: 11px 20px;
                    border: 1.5px solid #0b1630;
                    border-radius: 10px;
                    background: #ffffff;
                    color: #0b1630;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .rav-success-card {
                    text-align: center;
                    padding: 36px 24px;
                }
                .rav-success-icon {
                    width: 58px;
                    height: 58px;
                    margin: 0 auto 14px;
                    border-radius: 50%;
                    background: #f0fdf4;
                    border: 2px solid #86efac;
                    color: #16a34a;
                    font-size: 28px;
                    font-weight: 700;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .rav-success-card h2 {
                    margin: 0 0 8px;
                    font-size: 20px;
                    color: #0b1630;
                }
                .rav-success-card p {
                    margin: 0 auto;
                    max-width: 440px;
                    font-size: 14px;
                    line-height: 1.6;
                    color: #475569;
                }
                .rav-footer {
                    text-align: center;
                    margin-top: 22px;
                    font-size: 12px;
                    color: #64748b;
                    line-height: 1.6;
                }
                .rav-footer strong {
                    color: #0b1630;
                }
            `}</style>

            <div className="rav-wrap">
                <header className="rav-header">
                    <div className="rav-logo-band">
                        <div className="rav-logo-crop">
                            <img
                                src={ravLogo}
                                alt="RAV — PT. Raya Asta Vahana"
                                className="rav-logo-img"
                            />
                        </div>
                    </div>
                    <div className="rav-gold-rule" />
                    <div className="rav-header-body">
                        <span className="rav-badge">Portal Resmi</span>
                        <h1>Verifikasi Identitas Penyewa</h1>
                        <p>
                            Lengkapi data identitas, rencana sewa, dan dokumen berikut untuk proses
                            validasi sebelum konfirmasi booking unit.
                        </p>
                    </div>
                </header>

                {submittedSuccess ? (
                    <div className="rav-card rav-success-card">
                        <div className="rav-success-icon">✓</div>
                        <h2>Pengajuan Verifikasi Terkirim</h2>
                        <p>
                            {statusMsg ||
                                'Data verifikasi berhasil dikirim! Tim RAV Car Rental akan segera memprosesnya.'}
                        </p>
                        <button type="button" className="rav-btn-secondary" onClick={resetForm}>
                            Kirim Data Penyewa Lain
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit}>
                        {/* 1. Data Identitas */}
                        <section className="rav-card">
                            <div className="rav-section-title">
                                <span className="rav-step-num">1</span>
                                <h2>Data Identitas Penyewa</h2>
                            </div>
                            <div className="rav-grid">
                                <div className="rav-field">
                                    <label>
                                        Nama Lengkap (sesuai KTP) <span className="rav-req">*</span>
                                    </label>
                                    <input name="name" value={form.name} onChange={handleChange} required />
                                </div>
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>
                                            No. HP / WhatsApp <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="phone"
                                            type="tel"
                                            placeholder="08xxxxxxxxxx"
                                            value={form.phone}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                    <div className="rav-field">
                                        <label>
                                            Email Aktif <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="email"
                                            type="email"
                                            placeholder="nama@email.com"
                                            value={form.email}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="rav-field">
                                    <label>
                                        Alamat Asal (sesuai KTP) <span className="rav-req">*</span>
                                    </label>
                                    <textarea
                                        name="origin_address"
                                        rows={2}
                                        value={form.origin_address}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                                <div className="rav-field">
                                    <label>
                                        Alamat Sekarang (Domisili) <span className="rav-req">*</span>
                                    </label>
                                    <textarea
                                        name="current_address"
                                        rows={2}
                                        value={form.current_address}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>
                                            Status Tempat Tinggal <span className="rav-req">*</span>
                                        </label>
                                        <select
                                            name="residence_status"
                                            value={form.residence_status}
                                            onChange={handleChange}
                                        >
                                            <option value="Milik Sendiri">Milik Sendiri</option>
                                            <option value="Kontrak">Kontrak</option>
                                            <option value="Kos">Kos</option>
                                            <option value="Ikut Orang Tua/Keluarga">
                                                Ikut Orang Tua / Keluarga
                                            </option>
                                        </select>
                                    </div>
                                    <div className="rav-field">
                                        <label>
                                            Lama Menempati <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="residence_duration"
                                            placeholder="Contoh: 2 tahun"
                                            value={form.residence_duration}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>
                                            Status Pekerjaan <span className="rav-req">*</span>
                                        </label>
                                        <select
                                            name="occupation_type"
                                            value={form.occupation_type}
                                            onChange={handleChange}
                                        >
                                            <option value="worker">Pekerja</option>
                                            <option value="student">Mahasiswa</option>
                                        </select>
                                    </div>
                                    <div className="rav-field">
                                        <label>
                                            {form.occupation_type === 'student'
                                                ? 'Nama Perguruan Tinggi'
                                                : 'Nama Perusahaan'}{' '}
                                            <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="organization_name"
                                            value={form.organization_name}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="rav-field">
                                    <label>
                                        {form.occupation_type === 'student'
                                            ? 'Alamat Perguruan Tinggi'
                                            : 'Alamat Perusahaan'}{' '}
                                        <span className="rav-req">*</span>
                                    </label>
                                    <textarea
                                        name="organization_address"
                                        rows={2}
                                        value={form.organization_address}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>
                        </section>

                        {/* 2. Kontak Darurat */}
                        <section className="rav-card">
                            <div className="rav-section-title">
                                <span className="rav-step-num">2</span>
                                <h2>Kontak Darurat</h2>
                            </div>
                            <div className="rav-grid">
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>
                                            Nama Kontak Darurat <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="emergency_contact_name"
                                            value={form.emergency_contact_name}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                    <div className="rav-field">
                                        <label>
                                            Hubungan <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="emergency_contact_relation"
                                            placeholder="Contoh: Orang Tua / Kakak / Pasangan"
                                            value={form.emergency_contact_relation}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="rav-field">
                                    <label>
                                        No. HP Kontak Darurat <span className="rav-req">*</span>
                                    </label>
                                    <input
                                        name="emergency_contact_phone"
                                        type="tel"
                                        placeholder="08xxxxxxxxxx"
                                        value={form.emergency_contact_phone}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                                <div className="rav-field">
                                    <label>
                                        Alamat Kontak Darurat <span className="rav-req">*</span>
                                    </label>
                                    <textarea
                                        name="emergency_contact_address"
                                        rows={2}
                                        value={form.emergency_contact_address}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>
                        </section>

                        {/* 3. Media Sosial & Sumber Info */}
                        <section className="rav-card">
                            <div className="rav-section-title">
                                <span className="rav-step-num">3</span>
                                <h2>Media Sosial & Sumber Informasi</h2>
                            </div>
                            <div className="rav-grid">
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>Username Instagram</label>
                                        <input
                                            name="instagram_handle"
                                            placeholder="@username"
                                            value={form.instagram_handle}
                                            onChange={handleChange}
                                        />
                                    </div>
                                    <div className="rav-field">
                                        <label>Profil LinkedIn</label>
                                        <input
                                            name="linkedin_url"
                                            placeholder="https://linkedin.com/in/..."
                                            value={form.linkedin_url}
                                            onChange={handleChange}
                                        />
                                    </div>
                                </div>
                                <div className="rav-hint">
                                    * Minimal isi salah satu antara Instagram atau LinkedIn.
                                </div>
                                <div className="rav-field">
                                    <label>
                                        Mengetahui RAV Car Rental dari{' '}
                                        <span className="rav-req">*</span>
                                    </label>
                                    <select
                                        name="referral_source"
                                        value={form.referral_source}
                                        onChange={handleChange}
                                    >
                                        <option value="Instagram">Instagram</option>
                                        <option value="Google Maps / Search">
                                            Google Maps / Search
                                        </option>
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
                        <section className="rav-card">
                            <div className="rav-section-title">
                                <span className="rav-step-num">4</span>
                                <h2>Rencana Sewa</h2>
                            </div>
                            <div className="rav-grid">
                                <div className="rav-field">
                                    <label>
                                        Unit yang Direncanakan <span className="rav-req">*</span>
                                    </label>
                                    <input
                                        name="planned_unit"
                                        placeholder="Contoh: Innova Zenix / Brio / Avanza"
                                        value={form.planned_unit}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                                <div className="rav-grid-2">
                                    <div className="rav-field">
                                        <label>
                                            Tanggal Mulai Sewa <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="planned_start_date"
                                            type="date"
                                            value={form.planned_start_date}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                    <div className="rav-field">
                                        <label>
                                            Tanggal Selesai Sewa <span className="rav-req">*</span>
                                        </label>
                                        <input
                                            name="planned_end_date"
                                            type="date"
                                            min={form.planned_start_date || undefined}
                                            value={form.planned_end_date}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="rav-field">
                                    <label>
                                        Area Pemakaian <span className="rav-req">*</span>
                                    </label>
                                    <input
                                        name="planned_usage_area"
                                        placeholder="Contoh: Jabodetabek / Bandung"
                                        value={form.planned_usage_area}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>
                        </section>

                        {/* 5. Unggah Dokumen */}
                        <section className="rav-card">
                            <div className="rav-section-title">
                                <span className="rav-step-num">5</span>
                                <h2>Unggah Dokumen Identitas (Maks. 3 MB)</h2>
                            </div>
                            <div className="rav-grid">
                                {renderUploadField(
                                    'ktp',
                                    'Foto KTP *',
                                    'Pastikan seluruh bagian KTP terlihat jelas dan tidak silau.'
                                )}
                                {renderUploadField(
                                    'sim_a',
                                    'Foto SIM A *',
                                    'Gunakan foto SIM A yang masih berlaku.'
                                )}
                                {renderUploadField(
                                    'work_id',
                                    form.occupation_type === 'student'
                                        ? 'Foto Kartu Mahasiswa (KTM) *'
                                        : 'Foto ID Card / Identitas Kerja *',
                                    form.occupation_type === 'student'
                                        ? 'Pastikan nama dan perguruan tinggi terbaca jelas.'
                                        : 'Pastikan nama dan perusahaan terbaca jelas.'
                                )}
                                <div className="rav-hint">
                                    Foto otomatis dikompres di browser sebelum dikirim agar ringan
                                    dan aman di bawah batas 3 MB.
                                </div>
                            </div>
                        </section>

                        {/* 6. Persetujuan */}
                        <section className="rav-card">
                            <label className="rav-consent">
                                <input
                                    type="checkbox"
                                    name="consent_agreed"
                                    checked={form.consent_agreed}
                                    onChange={handleChange}
                                    required
                                />
                                <span>
                                    Saya menyatakan seluruh data dan dokumen yang saya kirimkan
                                    adalah benar, dan saya menyetujui{' '}
                                    <strong>RAV Car Rental (PT. Raya Asta Vahana)</strong> menyimpan
                                    serta menggunakan data tersebut khusus untuk keperluan
                                    verifikasi identitas penyewa.
                                </span>
                            </label>
                        </section>

                        {errorMsg && (
                            <div ref={errorRef} className="rav-alert-err" role="alert">
                                {errorMsg}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="rav-btn"
                            disabled={submitting || isProcessingAny}
                        >
                            {submitting
                                ? 'Mengirim Data...'
                                : isProcessingAny
                                  ? 'Memproses Foto...'
                                  : 'Kirim Data Verifikasi'}
                        </button>
                    </form>
                )}

                <footer className="rav-footer">
                    <div>
                        &copy; 2026 <strong>PT. Raya Asta Vahana</strong> — RAV Car Rental
                    </div>
                    <div>
                        Seluruh dokumen disimpan secara privat khusus untuk keperluan verifikasi
                        penyewa.
                    </div>
                </footer>
            </div>
        </div>
    );
}