(() => {
  if (!("IntersectionObserver" in window) || !document.createElement("canvas").getContext("2d")) return;

  const visible = new Map();
  let pointer = null;
  let frame = null;

  // Reuse soft lights instead of blurring thousands of individual points.
  function light(color, star, tinted = false) {
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const ctx = image.getContext("2d");
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (star) {
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.13, tinted ? color : "#fffaff");
      gradient.addColorStop(0.22, color + (tinted ? "ea" : "b0"));
      gradient.addColorStop(0.42, color + (tinted ? "68" : "42"));
    } else {
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.45, color + "78");
    }
    gradient.addColorStop(1, color + "00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    return image;
  }

  function createField(canvas) {
    const host = canvas.parentElement;
    const skills = host.classList.contains("skill-constellation");
    const disc = host.classList.contains("project-disc");
    const icon = disc || host.classList.contains("orbit-pill");
    const cover = host.closest("#project-tree, #project-nexde");
    const panel = disc && document.getElementById(host.closest("a").hash.slice(1));
    const colors = getComputedStyle(panel || canvas).getPropertyValue("--galaxy-colors").trim().split(/\s+/);
    if (disc) host.style.setProperty("--halo", colors[0]);
    const sparks = colors.map(color => light(color, true, !skills));
    const glows = (skills ? ["#8254d8"] : colors).map(color => light(color, false));
    const stars = Array.from({ length: disc ? 260 : icon ? 140 : skills ? 7600 : 2700 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const scatter = Math.random() + Math.random() + Math.random() - 1.5;
      // Leave a bright rim, with a softer dust field through gaps in the artwork.
      const interior = skills || (!icon && !cover && Math.random() < 0.46);
      const radius = interior ? Math.sqrt(Math.random()) : 1 + scatter * (icon || cover ? 0.13 : 0.30);
      const tint = 0.5 + Math.cos(angle) * 0.34 + Math.sin(angle) * 0.12 + scatter * 0.18;
      return {
        angle, radius, scatter,
        spread: Math.random(),
        spark: sparks[Math.floor(Math.max(0, Math.min(0.999, tint)) * sparks.length)],
        size: 2 + Math.pow(Math.random(), 5) * 5 + (Math.random() < 0.012 ? 9 : 0),
        phase: Math.random() * Math.PI * 2
      };
    });
    return {
      ctx: canvas.getContext("2d"), skills, icon, cover, stars, glows, flare: sparks[0],
      x: 0, y: 0, hover: 0, time: 0
    };
  }

  function draw(canvas, field, now) {
    const { ctx, skills, icon, cover, stars, glows, flare } = field;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.clearRect(0, 0, width, height);

    const px = pointer ? (pointer.x - left) / width * 2 - 1 : 0;
    const py = pointer ? (pointer.y - top) / height * 2 - 1 : 0;
    const inside = pointer && Math.abs(px) < 1 && Math.abs(py) < 1;
    const ease = 1 - Math.exp(-Math.min(50, now - field.time) / 155);
    field.time = now;
    field.x += ((inside ? px : 0) - field.x) * ease;
    field.y += ((inside ? py : 0) - field.y) * ease;
    field.hover += ((inside ? 1 : 0) - field.hover) * ease;
    const { x, y, hover } = field;
    const scale = Math.min(1, width / 700);
    const cx = width * 0.5;
    const cy = height * (skills ? 0.37 + scale * 0.06 : 0.5);
    const rx = icon ? cy - 9 : width * (skills ? 0.71 - scale * 0.14 : cover ? 0.45 : 0.38);
    const ry = icon ? cy - 9 : skills ? Math.min(height * 0.37, width * 0.44) : cover ? cy - 33 : height * 0.34;
    const turn = now * (icon ? 0.0003 : 0.000021) + x * (icon ? 0.85 : 0.19);
    const tilt = -Math.PI / 12 + x * 0.065;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    if (skills) {
      ctx.save();
      ctx.translate(cx + x * rx * 0.05, cy + y * ry * 0.09);
      ctx.rotate(tilt);
      ctx.globalAlpha = 0.6;
      ctx.drawImage(glows[0], -rx, -ry * 1.27, rx * 2, ry * 2.54);
      ctx.globalAlpha = 0.32;
      ctx.drawImage(flare, -rx, -ry * 0.59, rx * 1.86, ry * 1.18);
      ctx.translate(rx * 0.34, -ry * 0.45);
      ctx.rotate(-tilt);
      ctx.scale(0.5 + scale * 0.5, 0.5 + scale * 0.5);
      ctx.globalAlpha = 0.56;
      ctx.drawImage(glows[0], -110, -86, 220, 172);
      ctx.globalAlpha = 0.95;
      ctx.drawImage(flare, -68, -2, 136, 4);
      ctx.drawImage(flare, -2, -54, 4, 108);
      ctx.drawImage(flare, -21, -21, 42, 42);
      ctx.restore();
    } else if (!icon) {
      // Separate the pools of color so multicolor logos keep their distinct hues.
      ctx.globalAlpha = 0.19;
      const span = glows.length === 1 ? rx * 1.22 : rx * 0.96;
      glows.forEach((glow, i) => {
        const offset = (i - (glows.length - 1) / 2) * rx * (glows.length === 2 ? 1 : 0.62);
        ctx.drawImage(glow, cx + offset + x * 22 - span, cy + offset * 0.18 + y * 18 - ry * 1.3, span * 2, ry * 2.6);
      });
    }

    const count = icon ? stars.length : Math.min(stars.length, Math.round(width * (skills ? 6.8 : 3.6)));
    const reach = icon ? 34 : 150 * scale;
    for (let i = 0; i < count; i++) {
      const star = stars[i];
      const angle = star.angle + turn;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const u = cos * star.radius;
      const depth = sin * star.radius;
      let sx = cx + rx * u;
      let sy = cy + ry * depth;
      if (skills) {
        // Rotate the projected disk and its bright central band on the same axis.
        const across = rx * (u + x * 0.06 * depth);
        const along = ry * (depth * (0.18 + star.spread ** 2 * 0.88 + y * 0.16) + star.scatter * 0.25);
        sx = cx + across * cosTilt - along * sinTilt;
        sy = cy + across * sinTilt + along * cosTilt + y * ry * 0.09;
      } else if (cover) {
        // Round the orbit out to follow the edge of rectangular artwork.
        const edge = Math.pow(cos ** 8 + sin ** 8, -1 / 8);
        sx = cx + (sx - cx) * edge + x * 9;
        sy = cy + (sy - cy) * edge + y * 9;
      } else {
        if (icon) sx += (cx - cy) * u * star.spread;
        sy += (icon ? 3 : ry * 0.19) * (y * depth + x * u);
      }

      const dx = sx - cx * (1 + x);
      const dy = sy - height * 0.5 * (1 + y);
      const influence = hover * Math.max(0, 1 - (dx * dx + dy * dy) / (reach * reach)) ** 2;
      sx -= dy * influence * 0.44;
      sy += dx * influence * 0.44;
      const twinkle = Math.sin(star.phase + now * 0.0016);
      const fade = skills ? 1 - star.radius ** 6 : icon ? 1 : 0.9;
      ctx.globalAlpha = fade * (0.69 + twinkle * 0.17 + influence * 0.14);
      const size = star.size * (icon ? 0.75 : 0.7 + scale * 0.33) * (1 + depth * 0.24 + influence * 0.65);
      ctx.drawImage(star.spark, sx - size / 2, sy - size / 2, size, size);
    }
  }

  function animate(now) {
    for (const [canvas, field] of visible) {
      if (now - field.time >= (field.hover > 0.01 ? 14 : 32)) draw(canvas, field, now);
    }
    frame = requestAnimationFrame(animate);
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        visible.set(target, createField(target));
      } else {
        visible.delete(target);
        target.width = target.height = 0;
      }
    }
    if (visible.size && frame === null) frame = requestAnimationFrame(animate);
    if (!visible.size && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  });

  for (const host of document.querySelectorAll(".skill-constellation, .project-visual, .project-disc, .orbit-pill[data-stat]")) {
    const canvas = document.createElement("canvas");
    canvas.className = "galaxy";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    observer.observe(canvas);
  }

  window.addEventListener("pointermove", (event) => {
    pointer = event.pointerType === "touch" ? null : { x: event.clientX, y: event.clientY };
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer = null; });
  window.addEventListener("blur", () => { pointer = null; });
})();
