<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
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


