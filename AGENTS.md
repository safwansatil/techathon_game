<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. He Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Astroneer-Inspired Vector Game UI System

- **Bright & High-Contrast**: Do NOT use dark backgrounds. Main canvas must be a warm sand/cream base (`#FDF6E2` or `#F5EBE0`). Add chunky, bubbly, geometric accents (like space rover panels or flat vector materials).
- **Ink Outlines**: Everything (DOM components, canvas platforms, players, walls) must have a heavy, flat charcoal outline (`border: 5px solid #231F20` or `ctx.strokeStyle = '#231F20'`).
- **Offset Shadows**: Use flat, solid offset drop shadows (`6px 6px 0 #231F20`). When clicked or hovered, translate elements into their shadows by `3px` or `6px` to feel tactile and bouncy.
- **Color Palette (60-30-10 Rule)**:
  - **60% Neutral Base**: Warm Sand/Cream (`#FDF6E2` or `#F5EBE0`).
  - **30% Structure**: Deep Space Charcoal (`#231F20`) and Rover Steel Gray (`#3E4A56`).
  - **10% Pop Colors**: Vibrant Terran Orange (`#FF6B00`), Space Teal/Cyan (`#00BFA5`), and Marigold Yellow (`#FFB300`). Strictly avoid generic gradients, fuzzy shadows, or dark blue/violet tones. Keep it flat, vibrant, and clean.
- **Typography**: Extremely bold, blocky game font stacks like `Luckiest Guy` for headers, and clean, playful rounded fonts like `Fredoka` for body copy.
- **Chibi Characters**: Keep rovers and drone art round, bubbly, and cute (e.g., blushing pink cheeks, large glossy camera visors, smiling antenna flags).

# WallBot-Specific Styling Rules (Gothic-Steampunk Cyber-Citadel Theme)

- **Aesthetic Vibe**: Medieval Fantasy Robot Era. High-contrast gothic steel armor, polished brass mechanisms, dark oak shields, and glowing energy chambers.
- **Color Palette**: 
  - Neutral Base: Citadel Steel Silver (`#cbd5e1`) and Dark Steel (`#94a3b8`). Strictly avoid any warm cream, pale off-white, or sand tones.
  - Primary Structures: Aged Oak Brown (`#4E3D30`), Deep Knight Charcoal (`#1E2522`), and Steel Grey (`#64748B`).
  - Accent highlights: Crimson Knight Red (`#B91C1C` / `#EF4444`) and Cobalt/Sapphire Blue (`#1D4ED8` / `#3B82F6`).
  - Keep it flat, vibrant, and clean.
- **Typography**: Steampunk Slab Serif `Patua One` for headings, and geometric monospace/sans-serif `Space Grotesk` for layouts.
- **Robot Sprites & Wall Skins**:
  - **Sir Rust-a-Lot**: Tread Knight with steam pipes and crane arm. Places *Steam Pipe Palisades* (copper pipes emitting steam puffs).
  - **Paladin Prime**: 8-Wheeled fortress bot. Places *Heavy Iron Shield-Walls* (iron panels with gold crests).
  - **Squire Cog**: Single-gear clockwork runner with winding key. Places *Clockwork Gear Fences* (linked brass gears turning in place).
  - **Lady Spark-a-Lite**: Hover wizard dome with mechanical claws. Places *Energy Crystal Spires* (glowing magenta/teal crystals with magical embers).
  - **Archon Aero**: Spherical rings oracle with nested rings. Places *Gravitational Shield-Arches* (hovering copper hoops).
  - **Curiosity Squire**: Retro scanner scout with radar dish. Places *Laser Fence Sensors* (carbon posts with blue laser nets).
