(() => {
  if (!("IntersectionObserver" in window) || !document.createElement("canvas").getContext("2d")) return;

  const visible = new Map();
  let pointer = null;
  let frame = null;

  // Reuse soft lights instead of blurring thousands of individual points.
  function light(color, star) {
    const image = document.createElement("canvas");
    image.width = image.height = 64;
    const ctx = image.getContext("2d");
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (star) {
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(0.13, "#fffaff");
      gradient.addColorStop(0.22, color + "b0");
      gradient.addColorStop(0.42, color + "42");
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
    const skills = host.classList.contains("skill-stars");
    const icon = host.matches(".project-disc, .orbit-pill");
    const cover = host.closest("#project-zinging, #project-tree, #project-nexde");
    const color = getComputedStyle(canvas).getPropertyValue("--galaxy-color").trim();
    const stars = Array.from({ length: icon ? 140 : skills ? 6900 : 2300 }, () => {
      // A rotating hemisphere for Skills, a belt of dust around each project.
      const height = Math.random();
      const scatter = Math.random() + Math.random() + Math.random() - 1.5;
      return {
        angle: Math.random() * Math.PI * 2,
        height,
        radius: skills ? Math.sqrt(1 - height * height) : 1 + scatter * (icon || cover ? 0.13 : 0.30),
        scatter,
        size: 2 + Math.pow(Math.random(), 5) * 5 + (Math.random() < 0.012 ? 9 : 0),
        phase: Math.random() * Math.PI * 2
      };
    });
    return {
      ctx: canvas.getContext("2d"), skills, icon, cover, stars,
      glow: light(skills ? "#8254d8" : color, false), spark: light(color, true),
      x: 0, y: 0, hover: 0, time: 0
    };
  }

  function draw(canvas, field, now) {
    const { ctx, skills, icon, cover, stars, glow, spark } = field;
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
    const cx = width * 0.5;
    const cy = height * (skills ? 0.81 : 0.5);
    const rx = icon ? cx - 9 : width * (skills ? 0.49 : cover ? 0.46 : 0.37);
    const ry = icon ? cy - 9 : skills ? height * 0.58 : cover ? cy - 33 : height * 0.32;
    const turn = now * (icon ? 0.0003 : 0.000021) + x * (icon ? 0.85 : 0.19);
    const scale = Math.min(1, width / 700);

    if (!icon) {
      ctx.save();
      ctx.translate(cx + x * rx * 0.09, cy + y * ry * 0.12);
      ctx.rotate((skills ? -0.16 : -0.09) + x * 0.075);
      ctx.globalAlpha = skills ? 0.6 : 0.14;
      ctx.drawImage(glow, -rx, -ry * 1.38, rx * 2, ry * 2);
      if (skills) {
        ctx.globalAlpha = 0.32;
        ctx.drawImage(spark, -rx, -ry * 0.91, rx * 1.77, ry * 1.17);
      }
      ctx.restore();
    }

    if (skills) {
      // A small flare marks the crest while the closer stars pass in front.
      ctx.save();
      ctx.translate(cx + x * rx * 0.05, cy - ry * 1.06);
      ctx.scale(0.5 + scale * 0.5, 0.5 + scale * 0.5);
      ctx.globalAlpha = 0.56;
      ctx.drawImage(glow, -110, -86, 220, 172);
      ctx.globalAlpha = 0.95;
      ctx.drawImage(spark, -68, -2, 136, 4);
      ctx.drawImage(spark, -2, -54, 4, 108);
      ctx.drawImage(spark, -21, -21, 42, 42);
      ctx.restore();
    }

    const count = icon ? stars.length : Math.min(stars.length, Math.round(width * (skills ? 6 : 3)));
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
        sx += rx * x * 0.05 * star.height;
        sy = cy - ry * (star.height + y * depth * 0.24 + x * u * 0.13 - star.scatter * 0.10);
      } else if (cover) {
        // Round the orbit out to follow the edge of rectangular artwork.
        const edge = Math.pow(cos ** 8 + sin ** 8, -1 / 8);
        sx = cx + (sx - cx) * edge + x * 9;
        sy = cy + (sy - cy) * edge + y * 9;
      } else {
        sy += (icon ? 3 : ry * 0.19) * (y * depth + x * u);
      }

      const dx = sx - cx * (1 + x);
      const dy = sy - height * 0.5 * (1 + y);
      const influence = hover * Math.max(0, 1 - (dx * dx + dy * dy) / (reach * reach)) ** 2;
      sx -= dy * influence * 0.44;
      sy += dx * influence * 0.44;
      const twinkle = Math.sin(star.phase + now * 0.0016);
      const fade = skills ? Math.min(1, star.height * 2.5) : 1;
      ctx.globalAlpha = fade * (0.69 + twinkle * 0.17 + influence * 0.14);
      const size = star.size * (icon ? 0.75 : 0.7 + scale * 0.33) * (1 + depth * 0.24 + influence * 0.65);
      ctx.drawImage(spark, sx - size / 2, sy - size / 2, size, size);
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

  for (const host of document.querySelectorAll(".skill-stars, .project-visual, .project-disc, .orbit-pill[data-stat]")) {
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
