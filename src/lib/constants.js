export const PLATFORMS = [
  { id: 'paper',    name: 'Paper',    desc: 'Performance-optimized fork of Spigot (Recommended)', icon: '📄', tag: 'RECOMMENDED' },
  { id: 'purpur',   name: 'Purpur',   desc: 'Paper fork with extra gameplay features & configs', icon: '🟣' },
  { id: 'spigot',   name: 'Spigot',   desc: 'The original CraftBukkit-based plugin server', icon: '🔶' },
  { id: 'vanilla',  name: 'Vanilla',  desc: 'Official Mojang server with no plugin support', icon: '🧊' },
  { id: 'fabric',   name: 'Fabric',   desc: 'Lightweight mod loader for client & server mods', icon: '🧵' },
  { id: 'forge',    name: 'Forge',    desc: 'Heavy-duty mod loader with vast legacy support', icon: '⚒️' },
  { id: 'quilt',    name: 'Quilt',    desc: 'Community mod loader compatible with Fabric', icon: '🪡' },
  { id: 'velocity', name: 'Velocity', desc: 'High-performance Minecraft proxy', icon: '⚡', tag: 'PROXY' },
  { id: 'bungeecord', name: 'BungeeCord', desc: 'The original Minecraft network proxy', icon: '🌐', tag: 'PROXY' },
];

export const RAM_OPTIONS = [
  { value: 1024, label: '1 GB' },
  { value: 2048, label: '2 GB' },
  { value: 3072, label: '3 GB' },
  { value: 4096, label: '4 GB' },
  { value: 6144, label: '6 GB' },
  { value: 8192, label: '8 GB' },
  { value: 10240, label: '10 GB' },
  { value: 12288, label: '12 GB' },
  { value: 16384, label: '16 GB' },
];
