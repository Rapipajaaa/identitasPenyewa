use laravel::prelude::*;

use crate::http::handlers::verifikasi;

pub fn routes(route: &mut Router) {
    route.get("/", verifikasi::show);
    route.get("/verifikasi", async || Redirect::to("/"));
    route.post("/verifikasi", verifikasi::store);

    route.fallback(async || laravel::abort(404));
}
