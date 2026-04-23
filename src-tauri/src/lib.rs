use tauri::{AppHandle, Manager, Emitter};
use std::fs;
use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use std::collections::HashMap;
use tokio::sync::Mutex;
use tokio::process::{Child, Command};
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, BufReader, AsyncWriteExt};
use sysinfo::{ProcessRefreshKind, RefreshKind, System};
use regex::Regex;
use std::time::{Duration, Instant};
use std::sync::Mutex as StdMutex;

struct AppState {
    processes: Mutex<HashMap<String, Child>>,
    prev_rx: StdMutex<u64>,
    prev_tx: StdMutex<u64>,
    prev_network_time: StdMutex<Instant>,
}

fn get_dir_size(path: &std::path::Path) -> u64 {
    let mut size = 0u64;
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_dir() {
                    size += get_dir_size(&entry.path());
                } else {
                    size += meta.len();
                }
            }
        }
    }
    size
}
#[derive(Serialize, Deserialize, Clone)]
pub struct ServerInstance {
    id: String,
    name: String,
    platform: String,
    version: String,
    #[serde(rename = "apiKey")]
    api_key: String,
    status: String,
    #[serde(rename = "createdAt")]
    created_at: String,
    #[serde(rename = "ramMb")]
    ram_mb: u32,
    #[serde(rename = "maxPlayers")]
    max_players: u32,
    #[serde(default)]
    players: u32,
    #[serde(rename = "cpuPercent", default)]
    cpu_percent: u32,
    #[serde(rename = "ramUsedMb", default)]
    ram_used_mb: u32,
    #[serde(rename = "serverDir", default)]
    server_dir: String,
    #[serde(rename = "javaPath", default)]
    java_path: String,
    #[serde(default)]
    tps: f32,
    #[serde(default)]
    pid: u32,
}

#[derive(Serialize, Clone)]
pub struct JavaInfo {
    path: String,
    version: String,
}

#[tauri::command]
fn find_system_javas() -> Vec<JavaInfo> {
    let mut javas = vec![];
    let base_dirs = vec![
        "C:\\Program Files\\Java",
        "C:\\Program Files\\Eclipse Adoptium",
        "C:\\Program Files\\Amazon Corretto",
        "C:\\Program Files\\Microsoft",
    ];

    for base in base_dirs {
        if let Ok(entries) = fs::read_dir(base) {
            for entry in entries.flatten() {
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_dir() {
                        let mut java_exe = entry.path();
                        java_exe.push("bin");
                        java_exe.push("java.exe");
                        if java_exe.exists() {
                            if let Ok(output) = std::process::Command::new(&java_exe)
                                .arg("-version")
                                .output() {
                                let stderr = String::from_utf8_lossy(&output.stderr);
                                let mut version = "Unknown".to_string();
                                if let Some(cap) = regex::Regex::new(r#"version "([^"]+)""#).unwrap().captures(&stderr) {
                                    version = cap.get(1).unwrap().as_str().to_string();
                                }
                                javas.push(JavaInfo {
                                    path: java_exe.to_string_lossy().to_string(),
                                    version,
                                });
                            }
                        }
                    }
                }
            }
        }
    }
    
    // Also check generic `java` in PATH
    if let Ok(output) = std::process::Command::new("java").arg("-version").output() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let mut version = "Unknown".to_string();
        if let Some(cap) = regex::Regex::new(r#"version "([^"]+)""#).unwrap().captures(&stderr) {
            version = cap.get(1).unwrap().as_str().to_string();
        }
        let is_dup = javas.iter().any(|j| j.version == version);
        if !is_dup {
            javas.push(JavaInfo {
                path: "java".to_string(), // OS path
                version,
            });
        }
    }

    javas
}

fn get_servers_file(app: &AppHandle) -> PathBuf {
    let mut path = app.path().app_data_dir().unwrap_or_else(|_| PathBuf::from("."));
    fs::create_dir_all(&path).ok();
    path.push("servers.json");
    path
}

#[tauri::command]
fn get_servers(app: AppHandle) -> Vec<ServerInstance> {
    let file_path = get_servers_file(&app);
    if let Ok(contents) = fs::read_to_string(&file_path) {
        if let Ok(servers) = serde_json::from_str::<Vec<ServerInstance>>(&contents) {
            return servers;
        }
    }
    Vec::new()
}

#[tauri::command]
async fn create_server(app: AppHandle, name: String, platform: String, version: String, api_key: String, ram_mb: u32, max_players: u32, server_dir: String) -> Result<ServerInstance, String> {
    let mut servers = get_servers(app.clone());

    // Create the server directory if it doesn't exist
    if !server_dir.is_empty() {
        let dir = std::path::Path::new(&server_dir);
        fs::create_dir_all(dir).map_err(|e| format!("Failed to create server directory: {}", e))?;

        // Auto-accept EULA
        let eula_path = dir.join("eula.txt");
        let _ = fs::write(&eula_path, "eula=true\n");

        // Download server engine immediately during creation
        let jar_file = "server.jar";
        let mut jar_path = std::path::PathBuf::from(&server_dir);
        jar_path.push(jar_file);
        
        if !jar_path.exists() {
            let _ = app.emit(&format!("console-line-{}", "setup"), format!("[Mineway] Downloading {} {} server engine...", platform, version));
            if let Err(e) = download_server_engine(&app, "setup", &platform, &version, &jar_path).await {
                let _ = app.emit(&format!("console-line-{}", "setup"), format!("[Mineway] ERROR: {}", e));
                return Err(format!("Failed to download server engine: {}", e));
            }
            let _ = app.emit(&format!("console-line-{}", "setup"), "[Mineway] Download complete!");
        }
    }
    
    let new_server = ServerInstance {
        id: Uuid::new_v4().to_string(),
        name,
        platform,
        version,
        api_key,
        status: "stopped".to_string(),
        created_at: chrono::Utc::now().to_rfc3339(),
        ram_mb,
        max_players,
        players: 0,
        cpu_percent: 0,
        ram_used_mb: 0,
        server_dir,
        java_path: String::new(),
        tps: 0.0,
        pid: 0,
    };
    
    servers.push(new_server.clone());
    
    let file_path = get_servers_file(&app);
    let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
    fs::write(&file_path, json).map_err(|e| e.to_string())?;
    
    Ok(new_server)
}

#[tauri::command]
async fn delete_server(app: AppHandle, id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let mut servers = get_servers(app.clone());
    
    // Stop the server process if it's running and wait for it to exit
    {
        let mut processes = state.processes.lock().await;
        if let Some(mut child) = processes.remove(&id) {
            let _ = child.kill().await;
            // Wait for process to fully exit and release file handles
            let _ = child.wait().await;
        }
    }
    
    // Wait longer for file locks to be released by OS
    tokio::time::sleep(tokio::time::Duration::from_millis(1500)).await;
    
    // Try to delete the directory with retry logic
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        if !server.server_dir.is_empty() {
            let path = std::path::Path::new(&server.server_dir);
            if path.exists() {
                // Try multiple times with exponential backoff
                let mut last_error = None;
                for attempt in 0..5 {
                    match std::fs::remove_dir_all(path) {
                        Ok(_) => break,
                        Err(e) if attempt < 4 => {
                            last_error = Some(e);
                            tokio::time::sleep(tokio::time::Duration::from_millis(500 * (attempt + 1))).await;
                        }
                        Err(e) => {
                            return Err(format!("Failed to delete server directory after multiple attempts: {}", e));
                        }
                    }
                }
            }
        }
    }
    
    servers.retain(|s| s.id != id);
    
    let file_path = get_servers_file(&app);
    let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
    fs::write(&file_path, json).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
fn update_server(app: AppHandle, id: String, name: String, ram_mb: u32, server_dir: String, java_path: String) -> Result<ServerInstance, String> {
    let mut servers = get_servers(app.clone());
    let server_opt = servers.iter_mut().find(|s| s.id == id);
    
    if let Some(server) = server_opt {
        if !name.is_empty() {
            server.name = name;
        }
        if ram_mb > 0 {
            server.ram_mb = ram_mb;
        }
        if !server_dir.is_empty() {
            server.server_dir = server_dir;
        }
        if !java_path.is_empty() {
            server.java_path = java_path;
        }
        
        let s_clone = server.clone();
        let file_path = get_servers_file(&app);
        let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
        fs::write(&file_path, json).map_err(|e| e.to_string())?;
        
        return Ok(s_clone);
    }
    
    Err("Server not found".to_string())
}

async fn download_server_engine(app: &AppHandle, id: &str, platform: &str, version: &str, dest: &PathBuf) -> Result<(), String> {
    let lower_plat = platform.to_lowercase();
    let client = reqwest::Client::new();
    
    let url = if lower_plat == "paper" {
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching latest build for Paper {}...", version));
        
        let api_url = format!("https://api.papermc.io/v2/projects/paper/versions/{}", version);
        let build_resp = client.get(&api_url).send().await.map_err(|e| e.to_string())?;
        
        if !build_resp.status().is_success() {
            return Err(format!("Failed to fetch Paper API. Game version {} might not exist.", version));
        }
        
        let json: serde_json::Value = build_resp.json().await.map_err(|e| e.to_string())?;
        
        let builds_array = json["builds"].as_array().ok_or("No builds found for this version")?;
        let last_build = builds_array.last().and_then(|v| v.as_u64()).ok_or("Invalid build format")?;

        format!("https://api.papermc.io/v2/projects/paper/versions/{}/builds/{}/downloads/paper-{}-{}.jar", version, last_build, version, last_build)
    } else if lower_plat == "purpur" {
        format!("https://api.purpurmc.org/v2/purpur/{}/latest/download", version)
    } else if lower_plat == "vanilla" {
        // Fetch from Mojang's version manifest
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching Vanilla {} server jar...", version));
        
        let manifest_resp = client.get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
            .send().await.map_err(|e| e.to_string())?;
        
        if !manifest_resp.status().is_success() {
            return Err("Failed to fetch Mojang version manifest".to_string());
        }
        
        let manifest: serde_json::Value = manifest_resp.json().await.map_err(|e| e.to_string())?;
        
        let versions = manifest["versions"].as_array().ok_or("Invalid manifest format")?;
        let version_info = versions.iter()
            .find(|v| v["id"].as_str() == Some(version))
            .ok_or(format!("Version {} not found in Mojang manifest", version))?;
        
        let version_url = version_info["url"].as_str().ok_or("Invalid version info")?;
        
        let version_resp = client.get(version_url).send().await.map_err(|e| e.to_string())?;
        let version_data: serde_json::Value = version_resp.json().await.map_err(|e| e.to_string())?;
        
        version_data["downloads"]["server"]["url"]
            .as_str()
            .ok_or("Server jar URL not found in version data")?
            .to_string()
    } else if lower_plat == "fabric" {
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching Fabric {} server jar...", version));
        
        // Get latest loader version
        let loader_resp = client.get("https://meta.fabricmc.net/v2/versions/loader")
            .send().await.map_err(|e| e.to_string())?;
        
        let loaders: Vec<serde_json::Value> = loader_resp.json().await.map_err(|e| e.to_string())?;
        let latest_loader = loaders.first().ok_or("No Fabric loader versions found")?;
        let loader_version = latest_loader["version"].as_str().ok_or("Invalid loader version")?;
        
        // Get latest installer version
        let installer_resp = client.get("https://meta.fabricmc.net/v2/versions/installer")
            .send().await.map_err(|e| e.to_string())?;
        
        let installers: Vec<serde_json::Value> = installer_resp.json().await.map_err(|e| e.to_string())?;
        let latest_installer = installers.first().ok_or("No Fabric installer versions found")?;
        let installer_version = latest_installer["version"].as_str().ok_or("Invalid installer version")?;
        
        format!("https://meta.fabricmc.net/v2/versions/loader/{}/{}/{}/server/jar", version, loader_version, installer_version)
    } else if lower_plat == "quilt" {
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching Quilt {} server jar...", version));
        
        // Get latest loader version
        let loader_resp = client.get("https://meta.quiltmc.org/v3/versions/loader")
            .send().await.map_err(|e| e.to_string())?;
        
        let loaders: Vec<serde_json::Value> = loader_resp.json().await.map_err(|e| e.to_string())?;
        let latest_loader = loaders.first().ok_or("No Quilt loader versions found")?;
        let loader_version = latest_loader["version"].as_str().ok_or("Invalid loader version")?;
        
        // Get latest installer version
        let installer_resp = client.get("https://meta.quiltmc.org/v3/versions/installer")
            .send().await.map_err(|e| e.to_string())?;
        
        let installers: Vec<serde_json::Value> = installer_resp.json().await.map_err(|e| e.to_string())?;
        let latest_installer = installers.first().ok_or("No Quilt installer versions found")?;
        let installer_version = latest_installer["version"].as_str().ok_or("Invalid installer version")?;
        
        format!("https://meta.quiltmc.org/v3/versions/loader/{}/{}/{}/server/jar", version, loader_version, installer_version)
    } else if lower_plat == "forge" {
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching Forge {} server installer...", version));
        
        // Get Forge promotions manifest
        let promo_resp = client.get("https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json")
            .send().await.map_err(|e| e.to_string())?;
        
        if !promo_resp.status().is_success() {
            return Err("Failed to fetch Forge promotions".to_string());
        }
        
        let promo: serde_json::Value = promo_resp.json().await.map_err(|e| e.to_string())?;
        let promos = promo["promos"].as_object().ok_or("Invalid promotions format")?;
        
        // Find the recommended or latest version for this MC version
        let promo_key = format!("{}-recommended", version);
        let forge_version = if promos.contains_key(&promo_key) {
            promos[&promo_key].as_str().unwrap_or("")
        } else {
            let latest_key = format!("{}-latest", version);
            promos.get(&latest_key).and_then(|v| v.as_str()).unwrap_or("")
        };
        
        if forge_version.is_empty() {
            return Err(format!("No Forge version found for Minecraft {}", version));
        }
        
        format!("https://maven.minecraftforge.net/net/minecraftforge/forge/{}-{}/forge-{}-{}-installer.jar", version, forge_version, version, forge_version)
    } else if lower_plat == "neoforge" {
        let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Fetching NeoForge {} version...", version));
        
        // Get NeoForge versions
        let versions_resp = client.get("https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge")
            .send().await.map_err(|e| e.to_string())?;
        
        if !versions_resp.status().is_success() {
            return Err("Failed to fetch NeoForge versions".to_string());
        }
        
        let versions_data: serde_json::Value = versions_resp.json().await.map_err(|e| e.to_string())?;
        let versions = versions_data["versions"].as_array().ok_or("Invalid versions format")?;
        
        // Find version matching the MC version (NeoForge uses different versioning)
        // NeoForge versions for MC 1.20.1 start with 47.x, for 1.21 start with 21.x
        let neoforge_version = versions.iter()
            .filter_map(|v| v.as_str())
            .find(|v| {
                // Match based on MC version patterns
                if version.starts_with("1.21") && v.starts_with("21.") { return true; }
                if version.starts_with("1.20.6") && v.starts_with("20.6.") { return true; }
                if version.starts_with("1.20.4") && v.starts_with("20.4.") { return true; }
                if version.starts_with("1.20.1") && v.starts_with("47.") { return true; }
                false
            })
            .ok_or(format!("No NeoForge version found for Minecraft {}", version))?;
        
        format!("https://maven.neoforged.net/releases/net/neoforged/neoforge/{}/neoforge-{}-installer.jar", neoforge_version, neoforge_version)
    } else if lower_plat == "spigot" || lower_plat == "bukkit" {
        return Err(format!("Auto-download for {} is not supported due to BuildTools requirements. Please build the jar manually and upload it in the Files tab.", platform));
    } else {
        return Err(format!("Auto-download for {} is not supported yet.", platform));
    };

    let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Downloading {} {} JAR from: {}", platform, version, url));
    
    let mut response = reqwest::get(&url).await.map_err(|e| e.to_string())?;
    
    if !response.status().is_success() {
        return Err(format!("Download server returned {}", response.status()));
    }

    use tokio::io::AsyncWriteExt;
    let mut file = tokio::fs::File::create(dest).await.map_err(|e| e.to_string())?;
    
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    
    let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] Download complete. Starting engine..."));

    Ok(())
}

#[tauri::command]
async fn start_server(app: AppHandle, id: String, state: tauri::State<'_, AppState>) -> Result<ServerInstance, String> {
    let mut servers = get_servers(app.clone());
    let server_opt = servers.iter_mut().find(|s| s.id == id);
    
    if let Some(server) = server_opt {
        // Evaluate the Java execution path
        let java_exe = if !server.java_path.is_empty() {
            server.java_path.clone()
        } else {
            return Err("REQUIRE_JAVA".to_string());
        };

        // Check if the defined java works
        let java_check = std::process::Command::new(&java_exe)
            .arg("-version")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();

        if java_check.is_err() {
            return Err(format!("The specified Java path cannot be executed: {}", java_exe));
        }

        if server.server_dir.is_empty() {
            return Err("Server directory is not set. Please set it in Settings -> General.".to_string());
        }

        let dir = PathBuf::from(&server.server_dir);
        if !dir.exists() {
            return Err("Server directory does not exist!".to_string());
        }

        let jar_file = "server.jar";
        let mut jar_path = std::path::PathBuf::from(&server.server_dir);
        jar_path.push(jar_file);

        if !jar_path.exists() {
            let _ = fs::create_dir_all(&dir);
            if let Err(e) = download_server_engine(&app, &id, &server.platform, &server.version, &jar_path).await {
                let _ = app.emit(&format!("console-line-{}", id), format!("[Mineway] ERROR: {}", e));
                return Err(format!("Failed to auto-download server JAR: {}", e));
            }
        }
        
        let mut child_cmd = Command::new(&java_exe);
        child_cmd.current_dir(&dir)
                 .arg(format!("-Xms{}M", server.ram_mb))
                 .arg(format!("-Xmx{}M", server.ram_mb))
                 .arg("-jar")
                 .arg(jar_file)
                 .arg("nogui")
                 .stdout(Stdio::piped())
                 .stderr(Stdio::piped())
                 .stdin(Stdio::piped());
                 
        let mut child = child_cmd.spawn().map_err(|e| format!("Failed to spawn java: {}", e))?;
        
        let stdout = child.stdout.take().unwrap();
        let stderr = child.stderr.take().unwrap();
        
        let app_clone1 = app.clone();
        let id_clone1 = id.clone();
        tokio::spawn(async move {
            // Player count patterns: "There are 5 of a max of 20 players online" or "[Server thread/INFO]: There are 5/20 players online"
            let player_re = Regex::new(r"There are (\d+)(?:/| of a max of )(\d+)").unwrap();
            // TPS patterns for Paper/Spigot: "TPS: 20.0" or "TPS: 19.95, MSPT: 50.1"
            let tps_re = Regex::new(r"TPS[:\s]+(\d+\.?\d*)").unwrap();
            // Alternative player patterns
            let player_join_re = Regex::new(r"(\w+) joined the game").unwrap();
            let player_leave_re = Regex::new(r"(\w+) left the game").unwrap();
            
            let mut reader = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let file_path = get_servers_file(&app_clone1);
                let mut updated = false;
                
                // Parse player count from /list command output
                if let Some(caps) = player_re.captures(&line) {
                    if let (Some(p), Some(_)) = (caps.get(1), caps.get(2)) {
                        let count = p.as_str().parse::<u32>().unwrap_or(0);
                        if let Ok(data) = fs::read_to_string(&file_path) {
                            if let Ok(mut srvs) = serde_json::from_str::<Vec<ServerInstance>>(&data) {
                                if let Some(s) = srvs.iter_mut().find(|s| s.id == id_clone1) {
                                    s.players = count;
                                    let _ = fs::write(&file_path, serde_json::to_string_pretty(&srvs).unwrap_or_default());
                                    updated = true;
                                }
                            }
                        }
                    }
                }
                
                // Parse TPS from Paper/Spigot logs
                if let Some(caps) = tps_re.captures(&line) {
                    if let Some(t) = caps.get(1) {
                        let tps = t.as_str().parse::<f32>().unwrap_or(0.0);
                        if let Ok(data) = fs::read_to_string(&file_path) {
                            if let Ok(mut srvs) = serde_json::from_str::<Vec<ServerInstance>>(&data) {
                                if let Some(s) = srvs.iter_mut().find(|s| s.id == id_clone1) {
                                    s.tps = tps;
                                    let _ = fs::write(&file_path, serde_json::to_string_pretty(&srvs).unwrap_or_default());
                                    updated = true;
                                }
                            }
                        }
                    }
                }
                
                // emit event: console-line-{id}
                let _ = app_clone1.emit(&format!("console-line-{}", id_clone1), line);
            }
        });
        
        let app_clone2 = app.clone();
        let id_clone2 = id.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = app_clone2.emit(&format!("console-line-{}", id_clone2), line);
            }
        });
        
        let mut processes = state.processes.lock().await;
        
        // Setup Waiter for auto-shutdown sync
        
        // Get PID before storing the child process
        let pid = child.id().unwrap_or(0);
        processes.insert(id.clone(), child);

        // We run a background monitor to watch if it exits
        // Wait, tokio process child must not be mutably waited if it's already in the Hashmap, as we can't lock it forever.
        // For simplicity, we just assume `stop_server` or `kill_server` cleans it.
        // To build a true real-time watcher, we'd need to use a channel or Arc<Mutex<Child>>.

        server.status = "running".to_string();
        server.pid = pid;
        // Real stats will be fetched via separate monitoring - for now set to 0/initial
        server.cpu_percent = 0;
        server.ram_used_mb = 0;
        server.players = 0;
        server.tps = 0.0;
        
        let s_clone = server.clone();
        let file_path = get_servers_file(&app);
        let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
        fs::write(&file_path, json).map_err(|e| e.to_string())?;
        
        return Ok(s_clone);
    }
    
    Err("Server not found".to_string())
}

#[tauri::command]
async fn stop_server(app: AppHandle, id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    // Mark as stopping immediately in JSON so UI reflects the action
    {
        let mut servers = get_servers(app.clone());
        if let Some(server) = servers.iter_mut().find(|s| s.id == id) {
            server.status = "stopping".to_string();
            let file_path = get_servers_file(&app);
            let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
            let _ = fs::write(&file_path, json);
        }
    }

    let mut processes = state.processes.lock().await;
    if let Some(mut child) = processes.remove(&id) {
        if let Some(stdin) = child.stdin.as_mut() {
            let _ = tokio::io::AsyncWriteExt::write_all(stdin, b"stop\n").await;
        }
        
        // Wait for process to exit in background, then mark stopped in JSON
        let app_clone = app.clone();
        let id_clone = id.clone();
        tokio::spawn(async move {
            let _ = child.wait().await;
            let mut servers = get_servers(app_clone.clone());
            if let Some(server) = servers.iter_mut().find(|s| s.id == id_clone) {
                server.status = "stopped".to_string();
                server.pid = 0;
                server.cpu_percent = 0;
                server.ram_used_mb = 0;
                server.players = 0;
                server.tps = 0.0;
                let file_path = get_servers_file(&app_clone);
                if let Ok(json) = serde_json::to_string_pretty(&servers) {
                    let _ = fs::write(&file_path, json);
                }
            }
        });
        
        return Ok(());
    }
    Err("Server process not found".to_string())
}

#[tauri::command]
async fn kill_server(app: AppHandle, id: String, state: tauri::State<'_, AppState>) -> Result<ServerInstance, String> {
    let mut servers = get_servers(app.clone());
    let server_opt = servers.iter_mut().find(|s| s.id == id);
    
    // Kill the process if it exists
    {
        let mut processes = state.processes.lock().await;
        if let Some(mut child) = processes.remove(&id) {
            let _ = child.kill().await;
        }
    }
    
    if let Some(server) = server_opt {
        server.status = "stopped".to_string();
        server.pid = 0;
        server.cpu_percent = 0;
        server.ram_used_mb = 0;
        server.players = 0;
        server.tps = 0.0;
        
        let s_clone = server.clone();
        let file_path = get_servers_file(&app);
        let json = serde_json::to_string_pretty(&servers).map_err(|e| e.to_string())?;
        fs::write(&file_path, json).map_err(|e| e.to_string())?;
        
        return Ok(s_clone);
    }
    
    Err("Server not found".to_string())
}

#[tauri::command]
async fn send_console_command(id: String, command: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let mut processes = state.processes.lock().await;
    if let Some(child) = processes.get_mut(&id) {
        if let Some(stdin) = child.stdin.as_mut() {
            let mut cmd = command.clone();
            if !cmd.ends_with('\n') {
                cmd.push('\n');
            }
            stdin.write_all(cmd.as_bytes()).await.map_err(|e| format!("Write failed: {}", e))?;
            return Ok(());
        }
    }
    Err("Server process not found or stdin closed".to_string())
}

#[tauri::command]
fn read_server_file(app: AppHandle, id: String, file_path: String) -> Result<String, String> {
    let servers = get_servers(app.clone());
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        let mut target = std::path::PathBuf::from(&server.server_dir);
        let clean = file_path.trim_start_matches('/');
        target.push(clean);
        match fs::read_to_string(&target) {
            Ok(c) => return Ok(c),
            Err(e) => return Err(format!("Failed to read file: {}", e)),
        }
    }
    Err("Server not found".to_string())
}

#[tauri::command]
fn write_server_file(app: AppHandle, id: String, file_path: String, content: String) -> Result<(), String> {
    let servers = get_servers(app.clone());
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        let mut target = std::path::PathBuf::from(&server.server_dir);
        let clean = file_path.trim_start_matches('/');
        target.push(clean);
        
        if let Some(parent) = target.parent() {
            let _ = fs::create_dir_all(parent);
        }
        
        match fs::write(&target, content) {
            Ok(_) => return Ok(()),
            Err(e) => return Err(format!("Failed to write file: {}", e)),
        }
    }
    Err("Server not found".to_string())
}

#[tauri::command]
async fn download_addon(app: AppHandle, id: String, project_id: String, addon_type: String) -> Result<String, String> {
    let servers = get_servers(app.clone());
    let server = servers.iter().find(|s| s.id == id)
        .ok_or("Server not found")?;
    
    if server.server_dir.is_empty() {
        return Err("Server directory is not configured.".to_string());
    }
    
    // Determine target folder based on addon type
    let target_folder = if addon_type == "plugin" { "plugins" } else { "mods" };
    
    // Check if the server platform supports this addon type
    let lower_platform = server.platform.to_lowercase();
    if addon_type == "mod" && (lower_platform == "paper" || lower_platform == "purpur" || lower_platform == "spigot" || lower_platform == "bukkit") {
        return Err(format!(
            "Cannot install mods on a {} server. {} only supports plugins. Choose a Forge/Fabric/NeoForge server to install mods.",
            server.platform, server.platform
        ));
    }
    if addon_type == "plugin" && (lower_platform == "forge" || lower_platform == "fabric" || lower_platform == "neoforge") {
        return Err(format!(
            "Cannot install plugins on a {} server. {} only supports mods.",
            server.platform, server.platform
        ));
    }
    
    let mut target_dir = PathBuf::from(&server.server_dir);
    target_dir.push(target_folder);
    
    // Create the folder if it doesn't exist
    fs::create_dir_all(&target_dir).map_err(|e| format!("Failed to create {} folder: {}", target_folder, e))?;
    
    // Fetch the latest version from Modrinth API
    let client = reqwest::Client::builder()
        .user_agent("Mineway/1.0 (github.com/mineway)")
        .build()
        .map_err(|e| e.to_string())?;
    
    let versions_url = format!("https://api.modrinth.com/v2/project/{}/version", project_id);
    let versions_resp = client.get(&versions_url).send().await.map_err(|e| e.to_string())?;
    
    if !versions_resp.status().is_success() {
        return Err(format!("Failed to fetch versions from Modrinth (status {})", versions_resp.status()));
    }
    
    let versions: Vec<serde_json::Value> = versions_resp.json().await.map_err(|e| e.to_string())?;
    
    if versions.is_empty() {
        return Err("No versions available for this addon.".to_string());
    }
    
    // Get the first (latest) version's primary file
    let latest = &versions[0];
    let files = latest["files"].as_array().ok_or("No files in latest version")?;
    let primary_file = files.iter()
        .find(|f| f["primary"].as_bool().unwrap_or(false))
        .or_else(|| files.first())
        .ok_or("No downloadable file found")?;
    
    let download_url = primary_file["url"].as_str().ok_or("Missing download URL")?;
    let filename = primary_file["filename"].as_str().ok_or("Missing filename")?;
    
    // Download the file
    let mut response = client.get(download_url).send().await.map_err(|e| e.to_string())?;
    
    if !response.status().is_success() {
        return Err(format!("Download failed with status {}", response.status()));
    }
    
    let dest_path = target_dir.join(filename);
    let mut file = tokio::fs::File::create(&dest_path).await.map_err(|e| e.to_string())?;
    
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        use tokio::io::AsyncWriteExt;
        file.write_all(&chunk).await.map_err(|e| e.to_string())?;
    }
    
    Ok(filename.to_string())
}

#[derive(serde::Serialize)]
struct FileEntry {
    name: String,
    #[serde(rename = "isDir")]
    is_dir: bool,
    path: String,
    size: u64,
    date: String,
}

#[tauri::command]
fn list_server_files(app: AppHandle, id: String, path: String) -> Result<Vec<FileEntry>, String> {
    let servers = get_servers(app.clone());
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        let mut target = PathBuf::from(&server.server_dir);
        let clean_path = path.trim_start_matches('/');
        if !clean_path.is_empty() {
            target.push(clean_path);
        }
        
        if !target.exists() {
            return Ok(vec![]);
        }
        
        let mut entries = Vec::new();
        if let Ok(read_dir) = fs::read_dir(&target) {
            for entry in read_dir.flatten() {
                let meta = entry.metadata().ok();
                let is_dir = meta.as_ref().map(|m| m.is_dir()).unwrap_or(false);
                let size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                let modified = meta.as_ref()
                    .and_then(|m| m.modified().ok())
                    .map(|t| {
                        let dt: chrono::DateTime<chrono::Utc> = t.into();
                        dt.to_rfc3339()
                    })
                    .unwrap_or_default();
                
                let name = entry.file_name().to_string_lossy().to_string();
                let rel_path = if clean_path.is_empty() {
                    format!("/{}", name)
                } else {
                    format!("/{}/{}", clean_path, name)
                };
                
                entries.push(FileEntry {
                    name,
                    is_dir,
                    path: rel_path,
                    size,
                    date: modified,
                });
            }
        }
        return Ok(entries);
    }
    Err("Server not found".to_string())
}

#[tauri::command]
fn delete_server_file(app: AppHandle, id: String, file_path: String) -> Result<(), String> {
    let servers = get_servers(app.clone());
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        let mut target = PathBuf::from(&server.server_dir);
        let clean_path = file_path.trim_start_matches('/');
        target.push(clean_path);
        
        if target.is_dir() {
            fs::remove_dir_all(&target).map_err(|e| format!("Failed to delete directory: {}", e))?;
        } else {
            fs::remove_file(&target).map_err(|e| format!("Failed to delete file: {}", e))?;
        }
        return Ok(());
    }
    Err("Server not found".to_string())
}

#[tauri::command]
fn read_server_properties(app: AppHandle, id: String) -> Result<HashMap<String, String>, String> {
    let servers = get_servers(app.clone());
    if let Some(server) = servers.iter().find(|s| s.id == id) {
        let props_path = PathBuf::from(&server.server_dir).join("server.properties");
        if !props_path.exists() {
            return Ok(HashMap::new());
        }
        let content = fs::read_to_string(&props_path).map_err(|e| format!("Failed to read server.properties: {}", e))?;
        let mut map = HashMap::new();
        for line in content.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if let Some((key, value)) = line.split_once('=') {
                map.insert(key.trim().to_string(), value.trim().to_string());
            }
        }
        return Ok(map);
    }
    Err("Server not found".to_string())
}

#[derive(Serialize, Clone)]
pub struct ServerMetrics {
    cpu_percent: u32,
    ram_used_mb: u32,
    ram_total_mb: u32,
    players: u32,
    tps: f32,
}

#[tauri::command]
fn get_total_storage(app: AppHandle) -> Result<f64, String> {
    let servers = get_servers(app);
    let total_bytes: u64 = servers.iter().map(|s| {
        if !s.server_dir.is_empty() {
            get_dir_size(std::path::Path::new(&s.server_dir))
        } else { 0 }
    }).sum();
    Ok((total_bytes as f64) / 1024.0 / 1024.0 / 1024.0)
}

#[tauri::command]
fn get_system_network_rate(state: tauri::State<'_, AppState>) -> Result<f64, String> {
    let mut networks = sysinfo::Networks::new_with_refreshed_list();
    networks.refresh(true);
    let total_rx: u64 = networks.iter().map(|(_, n)| n.total_received()).sum();
    let total_tx: u64 = networks.iter().map(|(_, n)| n.total_transmitted()).sum();

    let now = Instant::now();
    let prev_rx = *state.prev_rx.lock().map_err(|e| e.to_string())?;
    let prev_tx = *state.prev_tx.lock().map_err(|e| e.to_string())?;
    let prev_time = *state.prev_network_time.lock().map_err(|e| e.to_string())?;

    let duration = now.duration_since(prev_time).as_secs_f64();
    let rx_delta = total_rx.saturating_sub(prev_rx);
    let tx_delta = total_tx.saturating_sub(prev_tx);

    let rate_mbps = if duration > 0.1 {
        let bytes_per_sec = (rx_delta + tx_delta) as f64 / duration;
        bytes_per_sec / 1024.0 / 1024.0
    } else {
        0.0
    };

    if let Ok(mut guard) = state.prev_rx.lock() {
        *guard = total_rx;
    }
    if let Ok(mut guard) = state.prev_tx.lock() {
        *guard = total_tx;
    }
    if let Ok(mut guard) = state.prev_network_time.lock() {
        *guard = now;
    }

    Ok(rate_mbps)
}

#[tauri::command]
fn get_server_metrics(app: AppHandle, id: String, _state: tauri::State<'_, AppState>) -> Result<ServerMetrics, String> {
    let servers = get_servers(app.clone());
    let server = servers.iter().find(|s| s.id == id).ok_or("Server not found")?;
    
    let mut sys = System::new_with_specifics(RefreshKind::nothing().with_processes(ProcessRefreshKind::everything()));
    sys.refresh_all();
    
    let mut cpu_percent = 0u32;
    let mut ram_used_mb = 0u32;
    
    if server.pid > 0 {
        if let Some(process) = sys.process(sysinfo::Pid::from(server.pid as usize)) {
            cpu_percent = process.cpu_usage().round() as u32;
            ram_used_mb = (process.memory() / 1024 / 1024) as u32; // bytes to MB
        }
    }
    
    Ok(ServerMetrics {
        cpu_percent,
        ram_used_mb,
        ram_total_mb: server.ram_mb,
        players: server.players,
        tps: server.tps,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(AppState {
        processes: Mutex::new(HashMap::new()),
        prev_rx: StdMutex::new(0),
        prev_tx: StdMutex::new(0),
        prev_network_time: StdMutex::new(Instant::now()),
    })
    .invoke_handler(tauri::generate_handler![
        get_servers,
        create_server,
        delete_server,
        update_server,
        start_server,
        stop_server,
        kill_server,
        send_console_command,
        read_server_file,
        write_server_file,
        list_server_files,
        delete_server_file,
        download_addon,
        find_system_javas,
        read_server_properties,
        get_server_metrics,
        get_total_storage,
        get_system_network_rate
    ])
    .plugin(tauri_plugin_dialog::init())
    .setup(|app| {
      // Set dark theme for all windows (especially for Windows title bar)
      #[cfg(desktop)]
      {
        use tauri::Manager;
        if let Some(window) = app.get_webview_window("main") {
          let _ = window.set_theme(Some(tauri::Theme::Dark));
        }
      }

      if cfg!(debug_assertions) {
        #[cfg(desktop)]
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
