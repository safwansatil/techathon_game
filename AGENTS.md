<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Vibrant Comic Book / Chibi Design System

- **Bright & High-Contrast**: Do NOT use dark backgrounds. The games must be fully visible in crowded festival booth settings. Use bright cream, pastel yellow, sky blue, or light orange bases.
- **Ink Outlines**: Everything (DOM components, canvas platforms, players, walls) must have a heavy, ink-black border outline (`border: 4px solid #14171d` or `ctx.lineWidth = 4` with `ctx.strokeStyle = '#14171d'`).
- **Offset Shadows**: Apply flat, solid offset drop shadows (`4px 4px 0 #14171d`) instead of fuzzy radial box-shadows. On hover/active states, translate elements by `2px` or `4px` into their shadows to make interactions tactile and bouncy.
- **Chibi Characters**: Keep rovers and drone art round, bubbly, and cute (e.g., blushing pink cheeks, large glossy camera visors, smiling antenna flags).

