// The RJPACC desktop app: one window showing the screens from src/.
//
// The Rust side does what the screens can't do themselves (design §1). In
// step 0b that's only the window itself; step 3 adds reading and writing the
// data files in Documents\RJPACC (the dev copy's in its own test folder), and
// step 6 the file picker for ING exports.
//
// `npm run dev` runs the dev copy: its own identifier and title
// (tauri.dev.conf.json), so it keeps its own window storage and runs beside
// an installed RJPACC.

// No black console window behind the app in the released version.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("RJPACC couldn't start");
}
