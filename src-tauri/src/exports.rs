// The ING exports folder (step 18; design §4; log §36, D121–D126): a drop
// folder, `C:\RJP_Documents\ING exports`, where an ING CSV export is saved so
// RJPACC can offer it, and an `Imported` folder inside it where each one goes
// once its rows are in.
//
// The folder is on Windows' own drive (C: on almost every PC), so the same
// installer works on another PC; RJPACC makes it the first time it looks. The
// dev copy has its own, `ING exports (dev copy)`, so it never takes the
// installed one's files. Claude's checks set RJPACC_EXPORTS_DIR to a test
// folder; only a debug build listens to it.
//
// As with the data files (files.rs), the screens never name a path: they ask
// for an export by its plain file name, which must be a `.csv` directly in
// the folder (D125).

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

/// Where moved exports go, inside the folder.
pub const IMPORTED: &str = "Imported";

/// Where the folder is, whether or not it's there yet.
fn folder_path() -> PathBuf {
    match test_folder() {
        Some(dir) => dir,
        None => {
            // Windows' own drive, as the system names it ("C:").
            let drive = std::env::var("SystemDrive").ok().filter(|d| !d.is_empty()).unwrap_or_else(|| "C:".to_string());
            PathBuf::from(format!("{drive}\\")).join("RJP_Documents").join(folder_name(cfg!(debug_assertions)))
        }
    }
}

/// The folder, made (with Imported) if it isn't there yet. A folder that
/// can't be made is reported when it's listed (Settings says so); RJPACC
/// itself still starts.
fn folder() -> Result<PathBuf, String> {
    let dir = folder_path();
    fs::create_dir_all(dir.join(IMPORTED)).map_err(|e| format!("{}: {e}", dir.display()))?;
    Ok(dir)
}

fn folder_name(dev: bool) -> &'static str {
    if dev {
        "ING exports (dev copy)"
    } else {
        "ING exports"
    }
}

/// Claude's checks' test folder; never in the installed app.
fn test_folder() -> Option<PathBuf> {
    if !cfg!(debug_assertions) {
        return None;
    }
    std::env::var_os("RJPACC_EXPORTS_DIR").filter(|d| !d.is_empty()).map(PathBuf::from)
}

/// Whether `name` is a plain export's name: ends `.csv` (any case), with
/// something before it, and no folder in it (no slash, backslash, colon or "..").
pub fn plain_csv(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    lower.len() > 4
        && lower.ends_with(".csv")
        && !name.contains(['/', '\\', ':'])
        && !name.contains("..")
        && name.trim() == name
}

/// Whether a file is hidden (Windows' hidden attribute).
#[cfg(windows)]
fn hidden(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    meta.file_attributes() & 0x2 != 0
}

#[cfg(not(windows))]
fn hidden(_: &fs::Metadata) -> bool {
    false
}

/// The exports waiting in `dir`: each `.csv` directly in it (not in Imported
/// or any other folder), oldest first by when it was last written, then by
/// name. Not one that's empty (a browser's placeholder while the download is
/// still coming), hidden, or Excel's `~$` lock file beside one it has open.
pub fn exports_in(dir: &Path) -> Result<Vec<String>, String> {
    let shown = |e: io::Error| format!("{}: {e}", dir.display());
    let mut found: Vec<(SystemTime, String)> = vec![];
    for entry in fs::read_dir(dir).map_err(shown)? {
        let entry = entry.map_err(shown)?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let meta = entry.metadata().map_err(shown)?;
        if !meta.is_file() || !plain_csv(&name) || name.starts_with("~$") || meta.len() == 0 || hidden(&meta) {
            continue;
        }
        found.push((meta.modified().unwrap_or(SystemTime::UNIX_EPOCH), name));
    }
    found.sort();
    Ok(found.into_iter().map(|(_, name)| name).collect())
}

fn export_path(dir: &Path, name: &str) -> Result<PathBuf, String> {
    if !plain_csv(name) {
        return Err(format!("{name:?} isn't an export's name: a .csv file in the ING exports folder"));
    }
    Ok(dir.join(name))
}

/// An export's text. Read leniently: anything that isn't UTF-8 becomes �, so
/// the preview can still say what's wrong with it.
pub fn read_in(dir: &Path, name: &str) -> Result<String, String> {
    let path = export_path(dir, name)?;
    let bytes = fs::read(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Moves an export into Imported, as `name`, or `name (2).csv`, `(3)`… if
/// that's taken. Returns the name it has there.
pub fn file_in(dir: &Path, name: &str) -> Result<String, String> {
    let from = export_path(dir, name)?;
    let imported = dir.join(IMPORTED);
    fs::create_dir_all(&imported).map_err(|e| format!("{}: {e}", imported.display()))?;
    let stem = &name[..name.len() - 4];
    let ext = &name[name.len() - 4..];
    let mut target = name.to_string();
    let mut n = 2;
    while imported.join(&target).exists() {
        target = format!("{stem} ({n}){ext}");
        n += 1;
    }
    fs::rename(&from, imported.join(&target)).map_err(|e| format!("{}: {e}", from.display()))?;
    Ok(target)
}

/// The folder's full path, for Settings and the banner (not made here, so a
/// folder that can't be made never stops RJPACC starting).
#[tauri::command]
pub fn exports_folder() -> String {
    folder_path().display().to_string()
}

/// The exports waiting in the folder, oldest first (exports_in).
#[tauri::command]
pub fn list_exports() -> Result<Vec<String>, String> {
    exports_in(&folder()?)
}

/// An export's text (read_in).
#[tauri::command]
pub fn read_export(name: String) -> Result<String, String> {
    read_in(&folder()?, &name)
}

/// Moves an export into Imported (file_in); returns its name there.
#[tauri::command]
pub fn file_export(name: String) -> Result<String, String> {
    file_in(&folder()?, &name)
}

/// Opens the folder in Explorer.
#[tauri::command]
pub fn open_exports_folder() -> Result<(), String> {
    let dir = folder()?;
    std::process::Command::new("explorer")
        .arg(&dir)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Couldn't open {}: {e}", dir.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A new, empty folder under the system's temporary folder for one test.
    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("rjpacc-exports-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join(IMPORTED)).unwrap();
        dir
    }

    #[test]
    fn only_a_plain_csv_name_is_an_export() {
        for ok in ["Transactions.csv", "ING export 2027-05.CSV", "a.csv"] {
            assert!(plain_csv(ok), "{ok}");
        }
        for bad in [".csv", "notes.txt", "Imported", "..\\budget.csv", "../x.csv", "C:x.csv", "sub\\x.csv", "sub/x.csv", "a..b.csv", " x.csv", "x.csv "] {
            assert!(!plain_csv(bad), "{bad}");
        }
    }

    #[test]
    fn the_exports_are_the_csv_files_in_the_folder_oldest_first() {
        let dir = scratch("list");
        fs::write(dir.join("second.csv"), "x").unwrap();
        // A second's gap, so the two are written at different times on any file system.
        std::thread::sleep(std::time::Duration::from_millis(1100));
        fs::write(dir.join("first-by-name.csv"), "x").unwrap();
        fs::write(dir.join("notes.txt"), "x").unwrap();
        fs::write(dir.join(IMPORTED).join("old.csv"), "x").unwrap();
        fs::create_dir_all(dir.join("folder.csv")).unwrap();
        // Excel's lock file beside one it has open, and a browser's empty placeholder mid-download.
        fs::write(dir.join("~$second.csv"), "x").unwrap();
        fs::write(dir.join("coming.csv"), "").unwrap();
        assert_eq!(exports_in(&dir).unwrap(), ["second.csv", "first-by-name.csv"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn a_hidden_file_isnt_an_export() {
        let dir = scratch("hidden");
        fs::write(dir.join("shown.csv"), "x").unwrap();
        fs::write(dir.join("hidden.csv"), "x").unwrap();
        let status = std::process::Command::new("attrib").arg("+h").arg(dir.join("hidden.csv")).status().unwrap();
        assert!(status.success());
        assert_eq!(exports_in(&dir).unwrap(), ["shown.csv"]);
        let _ = std::process::Command::new("attrib").arg("-h").arg(dir.join("hidden.csv")).status();
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_export_reads_back_even_if_it_isnt_utf8() {
        let dir = scratch("read");
        fs::write(dir.join("a.csv"), b"Date,Description\r\n01/02/2027,CAF\xc9\r\n").unwrap();
        assert_eq!(read_in(&dir, "a.csv").unwrap(), "Date,Description\r\n01/02/2027,CAF\u{fffd}\r\n");
        assert!(read_in(&dir, "..\\a.csv").is_err());
        assert!(read_in(&dir, "missing.csv").is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_export_moves_into_imported_with_a_free_name() {
        let dir = scratch("file");
        fs::write(dir.join("May.csv"), "one").unwrap();
        assert_eq!(file_in(&dir, "May.csv").unwrap(), "May.csv");
        fs::write(dir.join("May.csv"), "two").unwrap();
        assert_eq!(file_in(&dir, "May.csv").unwrap(), "May (2).csv");
        fs::write(dir.join("May.csv"), "three").unwrap();
        assert_eq!(file_in(&dir, "May.csv").unwrap(), "May (3).csv");
        assert_eq!(exports_in(&dir).unwrap(), Vec::<String>::new());
        assert_eq!(fs::read_to_string(dir.join(IMPORTED).join("May (2).csv")).unwrap(), "two");
        assert!(file_in(&dir, "gone.csv").is_err());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_dev_copy_has_its_own_folder() {
        assert_eq!(folder_name(false), "ING exports");
        assert_eq!(folder_name(true), "ING exports (dev copy)");
    }
}
