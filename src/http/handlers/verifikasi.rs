use laravel::db;
use laravel::http::{StatusCode, UploadedFile};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::storage;
use laravel::time::civil::Date;
use serde_json::json;

pub async fn show() -> Page {
    inertia::render("Verifikasi", props! {})
}

#[laravel::input]
#[validate(anyone)]
pub struct StoreVerifikasi {
    #[validate(required, max_length(150))]
    name: String,
    #[validate(required, max_length(30))]
    phone: String,
    #[validate(required, email, max_length(150))]
    email: String,
    #[validate(required)]
    origin_address: String,
    #[validate(required)]
    current_address: String,
    #[validate(required, max_length(50))]
    residence_status: String,
    #[validate(required, max_length(50))]
    residence_duration: String,
    #[validate(required, max_length(20))]
    occupation_type: String,
    #[validate(required, max_length(150))]
    organization_name: String,
    #[validate(required)]
    organization_address: String,
    #[validate(required, max_length(150))]
    emergency_contact_name: String,
    #[validate(required)]
    emergency_contact_address: String,
    #[validate(required, max_length(50))]
    emergency_contact_relation: String,
    #[validate(required, max_length(30))]
    emergency_contact_phone: String,
    instagram_handle: Option<String>,
    linkedin_url: Option<String>,
    #[validate(required, max_length(100))]
    referral_source: String,
    #[validate(required, max_length(100))]
    planned_unit: String,
    planned_start_date: Date,
    planned_end_date: Date,
    #[validate(required, max_length(150))]
    planned_usage_area: String,
    #[serde(default)]
    consent_agreed: bool,
    #[validate(required, image, max_kilobytes(3072))]
    ktp_file: UploadedFile,
    #[validate(required, image, max_kilobytes(3072))]
    sim_a_file: UploadedFile,
    #[validate(required, image, max_kilobytes(3072))]
    work_id_file: UploadedFile,
}

pub async fn store(Valid(form): Valid<StoreVerifikasi>) -> laravel::Result<Response> {
    // 1. Validasi aturan bisnis tambahan
    if form.instagram_handle.is_none() && form.linkedin_url.is_none() {
        return Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({ "message": "Minimal isi salah satu media sosial: Instagram atau LinkedIn." })),
        )
            .into_response());
    }

    if form.planned_end_date < form.planned_start_date {
        return Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({ "message": "Tanggal selesai sewa tidak boleh lebih awal dari tanggal mulai." })),
        )
            .into_response());
    }

    if !form.consent_agreed {
        return Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({ "message": "Anda wajib menyetujui pernyataan penyimpanan data verifikasi." })),
        )
            .into_response());
    }

    // 2. Upload 3 foto ke private bucket Supabase (disk "s3")
    let ktp_path = form.ktp_file.store("verifications/ktp").disk("s3").await?;
    let sim_a_path = form.sim_a_file.store("verifications/sim-a").disk("s3").await?;
    let work_id_path = form.work_id_file.store("verifications/work-id").disk("s3").await?;

    // 3. Simpan data ke tabel customer_verifications di Supabase PostgreSQL
    let insert_result = db::query!(
        "INSERT INTO customer_verifications (
            name, phone, email,
            origin_address, current_address, residence_status, residence_duration,
            occupation_type, organization_name, organization_address,
            emergency_contact_name, emergency_contact_address,
            emergency_contact_relation, emergency_contact_phone,
            instagram_handle, linkedin_url, referral_source,
            planned_unit, planned_start_date, planned_end_date, planned_usage_area,
            ktp_storage_path, sim_a_storage_path, work_id_storage_path,
            consent_agreed, consent_agreed_at, status
        ) VALUES (
            {form.name}, {form.phone}, {form.email},
            {form.origin_address}, {form.current_address}, {form.residence_status}, {form.residence_duration},
            {form.occupation_type}, {form.organization_name}, {form.organization_address},
            {form.emergency_contact_name}, {form.emergency_contact_address},
            {form.emergency_contact_relation}, {form.emergency_contact_phone},
            {form.instagram_handle}, {form.linkedin_url}, {form.referral_source},
            {form.planned_unit}, {form.planned_start_date}, {form.planned_end_date}, {form.planned_usage_area},
            {ktp_path}, {sim_a_path}, {work_id_path},
            {form.consent_agreed}, now(), 'pending'
        )"
    )
    .insert()
    .await;

    // Jika simpan DB gagal, hapus foto yang terlanjur terunggah agar bucket tetap bersih
    if let Err(err) = insert_result {
        let _ = storage::disk("s3")?
            .delete_many([&ktp_path, &sim_a_path, &work_id_path])
            .await;
        return Err(err);
    }

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Data verifikasi berhasil dikirim! Tim RAV Car Rental akan segera memprosesnya."
        })),
    )
        .into_response())
}
