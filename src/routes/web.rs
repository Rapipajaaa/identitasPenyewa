use laravel::prelude::*;

use crate::http::handlers::{verifikasi, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/verifikasi", verifikasi::show);
    route.post("/verifikasi", verifikasi::store);

    route.fallback(async || laravel::abort(404));
}
