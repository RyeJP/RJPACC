// The RJPACC desktop app: one window showing the screens from src/.
//
// The Rust side does what the screens can't do themselves (design §1): the
// window, and since step 3 the data files in Documents\RJPACC (files.rs; the
// dev copy's in Documents\RJPACC (dev copy)); since step 6, which years have
// a transactions file. The window's own file chooser picks the ING exports.
//
// `npm run dev` runs the dev copy: its own identifier and title
// (tauri.dev.conf.json), so it keeps its own window storage and runs beside
// an installed RJPACC.

// No black console window behind the app in the released version.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod files;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            files::data_folder,
            files::is_dev_copy,
            files::read_file,
            files::write_file,
            files::open_folder,
            files::transaction_years,
        ])
        .run(tauri::generate_context!())
        .expect("RJPACC couldn't start");
}
