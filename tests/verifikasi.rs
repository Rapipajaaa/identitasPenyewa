use laravel::testing::prelude::*;

#[laravel::test]
async fn the_home_page_renders_verifikasi(app: Application) {
    app.get("/").await.assert_ok();
}

#[laravel::test]
async fn the_legacy_verifikasi_route_redirects_home(app: Application) {
    app.get("/verifikasi").await.assert_redirect_to("/");
}
