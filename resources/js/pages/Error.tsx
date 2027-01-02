import { Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-ink">
            <main className="w-full max-w-[440px] rounded-2xl border border-stone-border bg-surface p-8 text-center shadow-[0_1px_2px_rgba(24,24,20,0.04)]">
                <span className="inline-flex items-center rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold tabular-nums text-rose-800">
                    HTTP {error.status}
                </span>
                <h1 className="mt-4 font-serif text-[28px] font-medium leading-tight text-ink">
                    Halaman Tidak Dapat Dimuat
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{error.message}</p>
                <Link
                    href="/"
                    className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-forest px-6 text-sm font-semibold text-white transition hover:bg-forest-hover"
                >
                    Kembali ke Formulir Verifikasi
                </Link>
            </main>
        </div>
    );
}
