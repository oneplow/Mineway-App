import { invoke as tauriInvoke } from '@tauri-apps/api/core';

/**
 * tauriCmd.js — Abstraction layer for Tauri IPC commands.
 * 
 * In dev mode (browser), these functions are mocked.
 * In production (Tauri window), they call the real Rust backend via @tauri-apps/api.
 */

// Simple check if we are in Tauri window
const IS_TAURI = typeof window !== 'undefined' && window.__TAURI_INTERNALS__ !== undefined;

/**
 * Invoke a Tauri command, or use a mock fallback in dev mode.
 * When running inside Tauri, it calls the real Rust backend.
 * When running in the browser (dev), it uses localStorage-based mocks.
 */
export async function invoke(cmd, args = {}) {
  if (cmd === 'get_available_versions') {
    return devMocks[cmd](args);
  }
  
  if (IS_TAURI) {
    try {
      return await tauriInvoke(cmd, args);
    } catch (e) {
      console.warn(`[Tauri IPC Error] ${cmd}:`, e);
      // Always throw the error in Tauri mode so UI can handle it properly
      throw e;
    }
  }
  // Dev-mode mocks
  return devMocks[cmd]?.(args);
}

// ── Dev-mode mock responses ───────────────────────────────────────

const devMocks = {
  get_servers: () => {
    const saved = localStorage.getItem('mw_servers');
    return saved ? JSON.parse(saved) : [];
  },

  create_server: ({ name, platform, version, apiKey, ramMb, maxPlayers, serverDir }) => {
    const servers = JSON.parse(localStorage.getItem('mw_servers') || '[]');
    const newServer = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2),
      name,
      platform,
      version,
      apiKey: apiKey || '',
      status: 'stopped',
      createdAt: new Date().toISOString(),
      ramMb: ramMb || 2048,
      javaPath: '',
      serverDir: serverDir || '',
      players: 0,
      maxPlayers: maxPlayers || 20,
      cpuPercent: 0,
      ramUsedMb: 0,
      tps: 20.0,
    };
    servers.push(newServer);
    localStorage.setItem('mw_servers', JSON.stringify(servers));
    return newServer;
  },

  delete_server: ({ id }) => {
    let servers = JSON.parse(localStorage.getItem('mw_servers') || '[]');
    servers = servers.filter(s => s.id !== id);
    localStorage.setItem('mw_servers', JSON.stringify(servers));
    return { success: true };
  },

  update_server: ({ id, name, ramMb, serverDir, javaPath }) => {
    const servers = JSON.parse(localStorage.getItem('mw_servers') || '[]');
    const idx = servers.findIndex(s => s.id === id);
    if (idx !== -1) {
      if (name) servers[idx].name = name;
      if (ramMb > 0) servers[idx].ramMb = ramMb;
      if (serverDir) servers[idx].serverDir = serverDir;
      if (javaPath) servers[idx].javaPath = javaPath;
      localStorage.setItem('mw_servers', JSON.stringify(servers));
      return servers[idx];
    }
    throw new Error('Server not found');
  },

  download_addon: async ({ id, projectId, addonType }) => {
    // In dev mode, just simulate a download
    await new Promise(r => setTimeout(r, 1500));
    return `${projectId}-latest.jar`;
  },

  find_system_javas: () => {
    return [
      { path: 'java', version: '21.0.2' },
      { path: 'C:\\Program Files\\Java\\jre1.8.0_401\\bin\\java.exe', version: '1.8.0_401' }
    ];
  },

  start_server: ({ id }) => {
    const servers = JSON.parse(localStorage.getItem('mw_servers') || '[]');
    const server = servers.find(s => s.id === id);
    if (server) {
      server.status = 'running';
      server.cpuPercent = Math.round(Math.random() * 30);
      server.ramUsedMb = 512 + Math.round(Math.random() * 1500);
      server.players = Math.floor(Math.random() * 5);
      server.tps = +(19 + Math.random()).toFixed(1);
      localStorage.setItem('mw_servers', JSON.stringify(servers));
    }
    return server;
  },

  stop_server: ({ id }) => {
    const servers = JSON.parse(localStorage.getItem('mw_servers') || '[]');
    const server = servers.find(s => s.id === id);
    if (server) {
      server.status = 'stopped';
      server.cpuPercent = 0;
      server.ramUsedMb = 0;
      server.players = 0;
      server.tps = 0;
      localStorage.setItem('mw_servers', JSON.stringify(servers));
    }
    return server;
  },

  send_command: ({ id, command }) => {
    return { output: `> ${command}\nCommand executed.` };
  },

  get_console_logs: ({ id }) => {
    return [
      '[00:00:01 INFO]: Starting minecraft server version 1.20.4',
      '[00:00:02 INFO]: Loading properties',
      '[00:00:02 INFO]: Default game type: SURVIVAL',
      '[00:00:03 INFO]: Preparing level "world"',
      '[00:00:05 INFO]: Preparing start region for dimension minecraft:overworld',
      '[00:00:08 INFO]: Time elapsed: 5234 ms',
      '[00:00:08 INFO]: Done (8.021s)! For help, type "help"',
      '[00:00:08 INFO]: [Mineway] Connecting to tunnel server...',
      '[00:00:09 INFO]: [Mineway] Connected! Tunnel is active.',
    ];
  },

  get_available_versions: async ({ platform }) => {
    try {
      if (platform === 'paper') {
        const res = await fetch('https://api.papermc.io/v2/projects/paper');
        const data = await res.json();
        return data.versions.reverse(); // Newest first
      }
      if (platform === 'purpur') {
        const res = await fetch('https://api.purpurmc.org/v2/purpur');
        const data = await res.json();
        return data.versions.reverse();
      }
      if (platform === 'velocity') {
        const res = await fetch('https://api.papermc.io/v2/projects/velocity');
        const data = await res.json();
        return data.versions.reverse();
      }
      if (platform === 'fabric') {
        const res = await fetch('https://meta.fabricmc.net/v2/versions/game');
        const data = await res.json();
        return data.map(v => v.version);
      }
      if (platform === 'quilt') {
        const res = await fetch('https://meta.quiltmc.org/v3/versions/game');
        const data = await res.json();
        return data.map(v => v.version);
      }
      if (platform === 'vanilla' || platform === 'spigot' || platform === 'forge') {
        // Use Mojang's official manifest for vanilla and legacy mod loaders
        const res = await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
        const data = await res.json();
        return data.versions.filter(v => v.type === 'release').map(v => v.id);
      }
    } catch (e) {
      console.warn(`Failed to fetch versions for ${platform}, using fallback`, e);
    }
    
    // Fallbacks
    const fallback = {
      paper: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5'],
      purpur: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.20.1', '1.19.4'],
      velocity: ['3.4.0', '3.3.0'],
      fabric: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4'],
      quilt: ['1.21.4', '1.21.3', '1.21.1'],
      vanilla: ['1.21.4', '1.21.3', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5'],
      spigot: ['1.21.4', '1.21.3', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5', '1.12.2', '1.8.8'],
      forge: ['1.21.4', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5', '1.12.2'],
      bungeecord: ['1.21', '1.20', '1.19', '1.18', '1.16', '1.12', '1.8']
    };
    return fallback[platform] || fallback.paper;
  },

  list_server_files: async ({ id, path }) => {
    // Mock files
    const allFiles = [
      { name: 'world', isDir: true, path: '/world', size: 0, date: '2026-04-21T00:00:00Z' },
      { name: 'plugins', isDir: true, path: '/plugins', size: 0, date: '2026-04-20T12:00:00Z' },
      { name: 'logs', isDir: true, path: '/logs', size: 0, date: '2026-04-21T01:00:00Z' },
      { name: 'server.properties', isDir: false, path: '/server.properties', size: 1024, date: '2026-04-21T02:00:00Z' },
      { name: 'bukkit.yml', isDir: false, path: '/bukkit.yml', size: 512, date: '2026-04-20T11:00:00Z' },
      { name: 'ops.json', isDir: false, path: '/ops.json', size: 2, date: '2026-04-19T10:00:00Z' },
      { name: 'eula.txt', isDir: false, path: '/eula.txt', size: 180, date: '2026-04-19T10:00:00Z' },
    ];
    
    // Simulate folder navigation
    if (path === '/plugins') {
      return [
        { name: 'EssentialsX.jar', isDir: false, path: '/plugins/EssentialsX.jar', size: 2500000, date: '2026-04-20T12:00:00Z' },
        { name: 'EssentialsX', isDir: true, path: '/plugins/EssentialsX', size: 0, date: '2026-04-20T12:01:00Z' }
      ];
    } else if (path === '/plugins/EssentialsX') {
      return [
        { name: 'config.yml', isDir: false, path: '/plugins/EssentialsX/config.yml', size: 3456, date: '2026-04-20T12:05:00Z' },
      ];
    }

    if (path === '/' || !path) {
      return allFiles;
    }
    return [];
  },

  read_server_file: async ({ id, filePath }) => {
    // In-memory mock storage if the user previously saved it
    const memKey = `mock_file_${id}_${filePath}`;
    if (localStorage.getItem(memKey)) {
      return localStorage.getItem(memKey);
    }

    if (filePath === '/server.properties') {
      return `#Minecraft server properties\n#Mon Apr 21 00:00:00 GMT 2026\ngenerator-settings=\nenforce-secure-profile=true\nallow-nether=true\ngamemode=survival\nbroadcast-console-to-ops=true\nenable-jmx-monitoring=false\ndifficulty=easy\nspawn-monsters=true\nop-permission-level=4\npvp=true\nentity-broadcast-range-percentage=100\nsnooper-enabled=true\nlevel-type=minecraft\\:normal\nhardcore=false\nenable-status=true\nenable-command-block=false\nmax-players=20\nnetwork-compression-threshold=256\nresource-pack-sha1=\nmax-world-size=29999984\nfunction-permission-level=2\nrcon.port=25575\nserver-port=25565\nserver-ip=\nspawn-npcs=true\nallow-flight=false\nlevel-name=world\nview-distance=10\nresource-pack=\nspawn-animals=true\nwhite-list=false\nrcon.password=\ngenerate-structures=true\nonline-mode=true\nmax-build-height=320\nlevel-seed=\nprevent-proxy-connections=false\nuse-native-transport=true\nmotd=A Minecraft Server\nenable-rcon=false`;
    } else if (filePath === '/eula.txt') {
      return `#By changing the setting below to TRUE you are indicating your agreement to our EULA (https://account.mojang.com/documents/minecraft_eula).\n#Mon Apr 21 00:00:00 GMT 2026\neula=true`;
    } else if (filePath === '/ops.json') {
      return `[\n  {\n    "uuid": "00000000-0000-0000-0000-000000000000",\n    "name": "Player1",\n    "level": 4,\n    "bypassesPlayerLimit": false\n  }\n]`;
    } else if (filePath === '/plugins/EssentialsX/config.yml') {
      return `ops-name-color: '4'\nnickname-prefix: '~'\nmax-nick-length: 15\n# A bunch of yaml configurations...\nteleport-cooldown: 0`;
    } else {
      return `Mock content for ${filePath}`;
    }
  },

  write_server_file: async ({ id, filePath, content }) => {
    localStorage.setItem(`mock_file_${id}_${filePath}`, content);
    return { success: true };
  },

  delete_server_file: async ({ id, filePath }) => {
    localStorage.removeItem(`mock_file_${id}_${filePath}`);
    return { success: true };
  }
};
