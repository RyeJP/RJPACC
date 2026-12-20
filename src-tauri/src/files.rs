// The data files (design §6, step 3): where they live, reading them, and
// saving them safely.
//
// The screens never name a path. They ask for a file by name, and only the
// names RJPACC uses are allowed (`budget.json`, `transactions-2027.json`…),
// so a fault in the screens can't read or write anywhere else on the PC.
//
// The folder is Documents\RJPACC for the installed app, and
// Documents\RJPACC (dev copy) for the dev copy (`npm run dev`, a debug build;
// D43), so the dev copy never touches the real data. Claude's checks set
// RJPACC_DATA_DIR to a test folder; only a debug build listens to it.

use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use tauri::Manager;

/// The data folder, made if it isn't there yet.
fn folder(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = match test_folder() {
        Some(dir) => dir,
        None => {
            let documents = app.path().document_dir().map_err(|e| format!("Couldn't find Documents: {e}"))?;
            documents.join(folder_name(cfg!(debug_assertions)))
        }
    };
    fs::create_dir_all(&dir).map_err(|e| format!("{}: {e}", dir.display()))?;
    Ok(dir)
}

fn folder_name(dev: bool) -> &'static str {
    if dev {
        "RJPACC (dev copy)"
    } else {
        "RJPACC"
    }
}

/// Claude's checks' test folder; never in the installed app.
fn test_folder() -> Option<PathBuf> {
    if !cfg!(debug_assertions) {
        return None;
    }
    std::env::var_os("RJPACC_DATA_DIR").filter(|d| !d.is_empty()).map(PathBuf::from)
}

/// Whether `name` is one of RJPACC's own data files: `budget.json`, the
/// budget an import replaced (`budget.before-import.json`, D50), or a year's
/// transactions, `transactions-2027.json`. Nothing with a path in it.
pub fn allowed(name: &str) -> bool {
    if name == "budget.json" || name == "budget.before-import.json" {
        return true;
    }
    match name.strip_prefix("transactions-").and_then(|n| n.strip_suffix(".json")) {
        Some(year) => year.len() == 4 && year.bytes().all(|b| b.is_ascii_digit()),
        None => false,
    }
}

fn file(app: &tauri::AppHandle, name: &str) -> Result<PathBuf, String> {
    if !allowed(name) {
        return Err(format!("RJPACC doesn't keep a file called {name:?}"));
    }
    Ok(folder(app)?.join(name))
}

/// The previous save kept beside a file (D46): budget.json → budget.previous.json.
pub fn previous_of(path: &Path) -> PathBuf {
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    path.with_file_name(format!("{stem}.previous.json"))
}

fn temporary_of(path: &Path) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(".rjpacc-tmp");
    PathBuf::from(name)
}

/// Writes a file safely (design §6): the new text goes to a temporary file
/// beside it and onto the disk first; the file as it was is copied to the
/// previous copy; then the new one is swapped in with one rename. A crash or
/// a full disk at any point leaves the file as it was, never half written.
pub fn write_safely(path: &Path, text: &str) -> Result<(), String> {
    write_with(path, text, |from, to| fs::rename(from, to))
}

/// write_safely, with the final swap passed in so the tests can make it fail.
fn write_with(path: &Path, text: &str, swap: impl Fn(&Path, &Path) -> io::Result<()>) -> Result<(), String> {
    let shown = |e: io::Error| format!("{}: {e}", path.display());
    let tmp = temporary_of(path);
    let previous = previous_of(path);
    let previous_tmp = temporary_of(&previous);
    let result = (|| {
        write_through(&tmp, text.as_bytes())?;
        if path.exists() {
            // The previous copy, itself swapped in whole.
            write_through(&previous_tmp, &fs::read(path)?)?;
            fs::rename(&previous_tmp, &previous)?;
        }
        swap(&tmp, path)
    })();
    if result.is_err() {
        // Nothing half-made is left in the folder (or copied to the USB backup).
        let _ = fs::remove_file(&tmp);
        let _ = fs::remove_file(&previous_tmp);
    }
    result.map_err(shown)
}

/// Writes bytes and waits until they're on the disk, not just in Windows' memory.
fn write_through(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut f = fs::File::create(path)?;
    f.write_all(bytes)?;
    f.sync_all()
}

/// The data folder's full path, for Settings and the backup reminder.
#[tauri::command]
pub fn data_folder(app: tauri::AppHandle) -> Result<String, String> {
    Ok(folder(&app)?.display().to_string())
}

/// Whether this is the dev copy, which shows a "pretend today is" box for
/// trying the backup reminder.
#[tauri::command]
pub fn is_dev_copy() -> bool {
    cfg!(debug_assertions)
}

/// A data file's text, or nothing if it isn't there yet (the first run).
#[tauri::command]
pub fn read_file(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    let path = file(&app, &name)?;
    match fs::read_to_string(&path) {
        Ok(text) => Ok(Some(text)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("{}: {e}", path.display())),
    }
}

/// Saves a data file safely (write_safely).
#[tauri::command]
pub fn write_file(app: tauri::AppHandle, name: String, text: String) -> Result<(), String> {
    write_safely(&file(&app, &name)?, &text)
}

/// The years with a transactions file in `dir`, oldest first (step 6). The
/// screens open every one, not only the years tracking covers now, so a
/// transaction kept before tracking starts is never missed (removing the line
/// or account it belongs to has to know about it). No folder yet: none.
pub fn transaction_years_in(dir: &Path) -> Result<Vec<u16>, String> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(vec![]),
        Err(e) => return Err(format!("{}: {e}", dir.display())),
    };
    let mut years = vec![];
    for entry in entries {
        let name = entry.map_err(|e| format!("{}: {e}", dir.display()))?.file_name();
        let name = name.to_string_lossy();
        if !allowed(&name) {
            continue;
        }
        if let Some(year) = name.strip_prefix("transactions-").and_then(|n| n.strip_suffix(".json")) {
            years.push(year.parse().map_err(|_| format!("{name}: not a year"))?);
        }
    }
    years.sort();
    Ok(years)
}

/// The years with a transactions file in the data folder (transaction_years_in).
#[tauri::command]
pub fn transaction_years(app: tauri::AppHandle) -> Result<Vec<u16>, String> {
    transaction_years_in(&folder(&app)?)
}

/// Opens the data folder in Explorer, for copying it to the USB drive.
#[tauri::command]
pub fn open_folder(app: tauri::AppHandle) -> Result<(), String> {
    let dir = folder(&app)?;
    // Explorer is a window of its own (no console flashes up). It's started,
    // not waited for: it reports a failure code even when it opened fine.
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
        let dir = std::env::temp_dir().join(format!("rjpacc-files-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn names(dir: &Path) -> Vec<String> {
        let mut out: Vec<String> = fs::read_dir(dir).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().into_owned()).collect();
        out.sort();
        out
    }

    #[test]
    fn the_years_with_transactions_are_listed_oldest_first() {
        let dir = scratch("years");
        for name in [
            "budget.json",
            "transactions-2028.json",
            "transactions-2026.json",
            "transactions-2026.previous.json",
            "transactions-2027.json.rjpacc-tmp",
            "transactions-27.json",
            "notes.txt",
        ] {
            fs::write(dir.join(name), "x").unwrap();
        }
        assert_eq!(transaction_years_in(&dir).unwrap(), [2026, 2028]);
        assert_eq!(transaction_years_in(&dir.join("not-there")).unwrap(), Vec::<u16>::new());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_save_reads_back_the_same() {
        let dir = scratch("same");
        let path = dir.join("budget.json");
        let text = "{\n  \"format\": 1,\n  \"name\": \"Café – 12½\"\n}\n";
        write_safely(&path, text).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
        // The first save has nothing before it, so no previous copy.
        assert_eq!(names(&dir), ["budget.json"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_previous_save_is_kept_beside_it() {
        let dir = scratch("previous");
        let path = dir.join("budget.json");
        write_safely(&path, "first").unwrap();
        write_safely(&path, "second").unwrap();
        write_safely(&path, "third").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "third");
        assert_eq!(fs::read_to_string(dir.join("budget.previous.json")).unwrap(), "second");
        assert_eq!(names(&dir), ["budget.json", "budget.previous.json"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn an_interrupted_save_leaves_the_old_file_whole() {
        let dir = scratch("interrupted");
        let path = dir.join("budget.json");
        write_safely(&path, "the old budget").unwrap();
        // The new text is written, then the swap fails (as a crash or a full disk would stop it).
        let failed = write_with(&path, "the new budget", |_, _| Err(io::Error::other("stopped part-way")));
        assert!(failed.unwrap_err().contains("stopped part-way"));
        assert_eq!(fs::read_to_string(&path).unwrap(), "the old budget");
        // No temporary file left behind.
        assert_eq!(names(&dir), ["budget.json", "budget.previous.json"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_save_stopped_while_keeping_the_previous_copy_leaves_nothing_half_made() {
        let dir = scratch("previous-fails");
        let path = dir.join("budget.json");
        write_safely(&path, "the old budget").unwrap();
        // A folder where the previous copy goes: the copy can't be swapped in.
        fs::create_dir(dir.join("budget.previous.json")).unwrap();
        assert!(write_safely(&path, "the new budget").is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "the old budget");
        assert_eq!(names(&dir), ["budget.json", "budget.previous.json"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_year_of_transactions_has_its_own_previous_copy() {
        assert_eq!(previous_of(Path::new("C:/x/transactions-2027.json")), Path::new("C:/x/transactions-2027.previous.json"));
    }

    #[test]
    fn only_rjpacc_own_file_names_are_allowed() {
        for ok in ["budget.json", "budget.before-import.json", "transactions-2027.json", "transactions-1999.json"] {
            assert!(allowed(ok), "{ok}");
        }
        for refused in [
            "",
            "budget.previous.json",
            "budget.before-import.previous.json",
            "Budget.json",
            "budget.json.rjpacc-tmp",
            "../budget.json",
            "..\\budget.json",
            "C:\\Windows\\win.ini",
            "sub/budget.json",
            "transactions-27.json",
            "transactions-20271.json",
            "transactions-abcd.json",
            "transactions-2027.json/../../x",
            "notes.txt",
        ] {
            assert!(!allowed(refused), "{refused}");
        }
    }

    #[test]
    fn the_dev_copy_has_its_own_folder() {
        assert_eq!(folder_name(false), "RJPACC");
        assert_eq!(folder_name(true), "RJPACC (dev copy)");
    }
}
