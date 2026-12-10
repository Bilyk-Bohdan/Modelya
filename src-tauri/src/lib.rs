use std::path::Path;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::Serialize;
#[cfg(target_os = "macos")]
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
#[cfg(any(target_os = "macos", target_os = "ios"))]
use tauri::{Emitter, Manager};
use tauri::State;

#[derive(Clone, Serialize)]
struct OpenedFilePayload {
    path: String,
    content: String,
}

struct InitialFileState(Mutex<Option<OpenedFilePayload>>);

fn read_modelya_path(path: &Path) -> Option<OpenedFilePayload> {
    let is_modelya = path
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("modelya"))
        .unwrap_or(false);

    if !is_modelya || !path.is_file() {
        return None;
    }

    let content = std::fs::read_to_string(path).ok()?;
    Some(OpenedFilePayload {
        path: path.to_string_lossy().to_string(),
        content,
    })
}

#[tauri::command]
fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[tauri::command]
fn platform_hint() -> &'static str {
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        "macos-arm64"
    }
    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    {
        "macos-x64"
    }
    #[cfg(target_os = "windows")]
    {
        "windows-x64"
    }
    #[cfg(not(any(
        all(target_os = "macos", target_arch = "aarch64"),
        all(target_os = "macos", target_arch = "x86_64"),
        target_os = "windows"
    )))]
    {
        "other"
    }
}

#[tauri::command]
async fn fetch_latest_release() -> Result<String, String> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .user_agent(concat!("Modelya/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|err| format!("Erreur client HTTP : {err}"))?;

    let response = client
        .get("https://api.github.com/repos/Bilyk-Bohdan/Modelya/releases/latest")
        .header("Accept", "application/vnd.github+json")
        .header("Cache-Control", "no-cache")
        .send()
        .await
        .map_err(|err| format!("Impossible de contacter GitHub : {err}"))?;

    let status = response.status();
    if !status.is_success() {
        return Err(format!("GitHub a répondu HTTP {}", status.as_u16()));
    }

    response
        .text()
        .await
        .map_err(|err| format!("Réponse GitHub illisible : {err}"))
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") {
        return Err("Seules les URLs HTTPS sont autorisées.".to_string());
    }

    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg(trimmed).spawn();

    #[cfg(target_os = "windows")]
    let result = std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", trimmed])
        .spawn();

    #[cfg(all(unix, not(target_os = "macos")))]
    let result = std::process::Command::new("xdg-open").arg(trimmed).spawn();

    result
        .map(|_| ())
        .map_err(|err| format!("Impossible d'ouvrir le lien : {err}"))
}

#[tauri::command]
fn take_initial_open_file(state: State<'_, InitialFileState>) -> Option<OpenedFilePayload> {
    state.0.lock().ok().and_then(|mut guard| guard.take())
}

#[cfg(target_os = "macos")]
fn setup_macos_menu(app: &mut tauri::App) -> tauri::Result<()> {
    let app_settings = MenuItemBuilder::with_id("app-settings", "Réglages…")
        .accelerator("CmdOrCtrl+,")
        .build(app)?;

    let check_updates = MenuItemBuilder::with_id(
        "app-check-updates",
        "Vérifier les mises à jour…",
    )
    .build(app)?;

    let app_menu = SubmenuBuilder::new(app, "Modelya")
        .item(&PredefinedMenuItem::about(
            app,
            Some("À propos de Modelya"),
            None,
        )?)
        .separator()
        .item(&app_settings)
        .item(&check_updates)
        .separator()
        .item(&PredefinedMenuItem::services(app, Some("Services"))?)
        .separator()
        .item(&PredefinedMenuItem::hide(app, Some("Masquer Modelya"))?)
        .item(&PredefinedMenuItem::hide_others(
            app,
            Some("Masquer les autres"),
        )?)
        .item(&PredefinedMenuItem::show_all(app, Some("Tout afficher"))?)
        .separator()
        .item(&PredefinedMenuItem::quit(app, Some("Quitter Modelya"))?)
        .build()?;

    let file_new = MenuItemBuilder::with_id("file-new", "Nouveau schéma")
        .accelerator("CmdOrCtrl+N")
        .build(app)?;
    let file_open = MenuItemBuilder::with_id("file-open", "Ouvrir…")
        .accelerator("CmdOrCtrl+O")
        .build(app)?;
    let file_save = MenuItemBuilder::with_id("file-save", "Enregistrer")
        .accelerator("CmdOrCtrl+S")
        .build(app)?;
    let file_save_as = MenuItemBuilder::with_id("file-save-as", "Enregistrer sous…")
        .accelerator("CmdOrCtrl+Shift+S")
        .build(app)?;

    let export_svg =
        MenuItemBuilder::with_id("export-svg", "Image vectorielle (.svg)").build(app)?;
    let export_png =
        MenuItemBuilder::with_id("export-png", "Image haute résolution (.png)").build(app)?;
    let export_pdf =
        MenuItemBuilder::with_id("export-pdf", "Document PDF (.pdf)").build(app)?;
    let export_sql =
        MenuItemBuilder::with_id("export-sql", "Script SQL (.sql)").build(app)?;
    let export_jmerise =
        MenuItemBuilder::with_id("export-jmerise", "Export pour JMerise (.sql)").build(app)?;

    let export_submenu = SubmenuBuilder::new(app, "Exporter")
        .item(&export_svg)
        .item(&export_png)
        .item(&export_pdf)
        .separator()
        .item(&export_sql)
        .item(&export_jmerise)
        .build()?;

    let file_menu = SubmenuBuilder::new(app, "Fichier")
        .item(&file_new)
        .item(&file_open)
        .separator()
        .item(&file_save)
        .item(&file_save_as)
        .separator()
        .item(&export_submenu)
        .separator()
        .item(&PredefinedMenuItem::close_window(
            app,
            Some("Fermer la fenêtre"),
        )?)
        .build()?;

    let edit_undo = MenuItemBuilder::with_id("edit-undo", "Annuler")
        .accelerator("CmdOrCtrl+Z")
        .build(app)?;
    let edit_redo = MenuItemBuilder::with_id("edit-redo", "Rétablir")
        .accelerator("CmdOrCtrl+Shift+Z")
        .build(app)?;

    let edit_menu = SubmenuBuilder::new(app, "Édition")
        .item(&edit_undo)
        .item(&edit_redo)
        .separator()
        .item(&PredefinedMenuItem::cut(app, Some("Couper"))?)
        .item(&PredefinedMenuItem::copy(app, Some("Copier"))?)
        .item(&PredefinedMenuItem::paste(app, Some("Coller"))?)
        .item(&PredefinedMenuItem::select_all(
            app,
            Some("Tout sélectionner"),
        )?)
        .build()?;

    let view_mcd = MenuItemBuilder::with_id("view-mcd", "Vue MCD")
        .accelerator("CmdOrCtrl+1")
        .build(app)?;
    let view_mld = MenuItemBuilder::with_id("view-mld", "Vue MLD")
        .accelerator("CmdOrCtrl+2")
        .build(app)?;
    let view_sql = MenuItemBuilder::with_id("view-sql", "Vue SQL")
        .accelerator("CmdOrCtrl+3")
        .build(app)?;
    let view_inspector = MenuItemBuilder::with_id(
        "view-toggle-inspector",
        "Afficher / masquer l'inspecteur",
    )
    .accelerator("CmdOrCtrl+\\")
    .build(app)?;

    let view_menu = SubmenuBuilder::new(app, "Affichage")
        .item(&view_mcd)
        .item(&view_mld)
        .item(&view_sql)
        .separator()
        .item(&view_inspector)
        .build()?;

    let window_menu = SubmenuBuilder::new(app, "Fenêtre")
        .item(&PredefinedMenuItem::minimize(app, Some("Réduire"))?)
        .item(&PredefinedMenuItem::maximize(app, Some("Agrandir"))?)
        .item(&PredefinedMenuItem::fullscreen(app, Some("Plein écran"))?)
        .build()?;

    let menu = MenuBuilder::new(app)
        .items(&[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu])
        .build()?;

    app.set_menu(menu)?;
    app.on_menu_event(|app_handle, event| {
        let _ = app_handle.emit("modelya://menu-action", event.id().as_ref());
    });

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_file = std::env::args_os()
        .skip(1)
        .find_map(|arg| read_modelya_path(&PathBuf::from(arg)));

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(InitialFileState(Mutex::new(initial_file)))
        .setup(|app| {
            #[cfg(target_os = "macos")]
            setup_macos_menu(app)?;
            #[cfg(not(target_os = "macos"))]
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_version,
            platform_hint,
            fetch_latest_release,
            open_external_url,
            take_initial_open_file
        ])
        .build(tauri::generate_context!())
        .expect("Erreur lors du démarrage de Modelya");

    app.run(|app_handle, event| {
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = event {
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    if let Some(payload) = read_modelya_path(&path) {
                        if let Ok(mut guard) = app_handle.state::<InitialFileState>().0.lock() {
                            *guard = Some(payload.clone());
                        }
                        let _ = app_handle.emit("modelya://open-file", payload);
                        break;
                    }
                }
            }
        }
        #[cfg(not(any(target_os = "macos", target_os = "ios")))]
        let _ = (app_handle, event);
    });
}
