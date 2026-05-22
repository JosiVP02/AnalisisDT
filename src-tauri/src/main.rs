#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::{Command, Stdio};
use std::os::windows::process::CommandExt;
use std::net::TcpStream;
use std::time::{Duration, Instant};
use std::thread;
use std::fs;
use tauri::Manager;

const CREATE_NO_WINDOW: u32 = 0x08000000;

fn wait_for_backend(port: u16, timeout_secs: u64) -> bool {
    let addr = format!("127.0.0.1:{}", port);
    let deadline = Instant::now() + Duration::from_secs(timeout_secs);
    while Instant::now() < deadline {
        if TcpStream::connect(&addr).is_ok() {
            return true;
        }
        thread::sleep(Duration::from_millis(300));
    }
    false
}

fn port_in_use(port: u16) -> bool {
    TcpStream::connect(format!("127.0.0.1:{}", port)).is_ok()
}

fn start_backend(app: &tauri::AppHandle) -> Result<(), String> {
    if port_in_use(8000) {
        return Ok(());
    }

    let python_path = app
        .path()
        .resolve("runtime/python/python.exe", tauri::path::BaseDirectory::Resource)
        .map_err(|e| format!("Python no encontrado: {}", e))?;

    let launcher_path = app
        .path()
        .resolve("runtime/backend_launcher.py", tauri::path::BaseDirectory::Resource)
        .map_err(|e| format!("Launcher no encontrado: {}", e))?;

    let log_path = dirs::document_dir().unwrap_or_default().join("SmartInventory_debug.log");
    let _ = fs::write(&log_path, format!(
        "python: {:?} existe={}\nlauncher: {:?} existe={}\n",
        python_path, python_path.exists(),
        launcher_path, launcher_path.exists()
    ));

    if !python_path.exists() {
        return Err(format!("No existe python: {:?}", python_path));
    }
    if !launcher_path.exists() {
        return Err(format!("No existe launcher: {:?}", launcher_path));
    }

    let stderr_file = fs::File::create(
        dirs::document_dir().unwrap_or_default().join("SmartInventory_backend.log")
    ).map_err(|e| e.to_string())?;
    let stdout_file = fs::File::create(
        dirs::document_dir().unwrap_or_default().join("SmartInventory_stdout.log")
    ).map_err(|e| e.to_string())?;

    Command::new(&python_path)
        .arg(&launcher_path)
        .creation_flags(CREATE_NO_WINDOW)
        .stdout(stdout_file)
        .stderr(stderr_file)
        .spawn()
        .map_err(|e| format!("Error al lanzar Python: {}", e))?;

    if !wait_for_backend(8000, 60) {
        return Err("El backend no respondió en 60 segundos".to_string());
    }

    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let handle = app.handle().clone();
            if let Err(e) = start_backend(&handle) {
                eprintln!("Error iniciando backend: {}", e);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error al ejecutar tauri");
}