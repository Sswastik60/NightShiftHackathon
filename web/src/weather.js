export const TIME_MODES = ["auto", "day", "dusk", "night"];
export const WEATHER_MODES = ["auto", "clear", "breeze", "rain"];

/**
 * Resolve effective time-of-day scene from explicit mode or local clock.
 * @param {"auto" | "day" | "dusk" | "night"} mode
 * @param {Date} now
 * @returns {"day" | "dusk" | "night"}
 */
export function resolveTimeOfDay(mode = "auto", now = new Date()) {
  if (mode === "day" || mode === "dusk" || mode === "night") return mode;
  const hour = now.getHours();
  if (hour >= 6 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

/**
 * Map an Open-Meteo WMO weather code & wind speed to FlakeClinic atmosphere.
 * @param {{ weather_code?: number, wind_speed_10m?: number }} current
 * @returns {"clear" | "breeze" | "rain"}
 */
export function mapWeatherCondition(current = {}) {
  const code = Number(current.weather_code ?? 0);
  const wind = Number(current.wind_speed_10m ?? 0);
  if (code >= 51) return "rain";
  if (wind >= 18 || (code >= 2 && code <= 48)) return "breeze";
  return "clear";
}

/**
 * Opt-in local weather lookup using browser geolocation + Open-Meteo (no API key).
 */
export async function fetchLocalWeather() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Location is unavailable in this browser.");
  }
  const coords = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      pos => resolve(pos.coords),
      err => reject(new Error(err.code === 1 ? "Location permission was denied." : "Could not determine your location.")),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 }
    );
  });
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude.toFixed(3)}` +
    `&longitude=${coords.longitude.toFixed(3)}` +
    `&current=temperature_2m,weather_code,is_day,wind_speed_10m`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather service did not respond.");
  const data = await res.json();
  const current = data.current || {};
  const condition = mapWeatherCondition(current);
  const labels = { clear: "Clear sky", breeze: "Breezy", rain: "Rain" };
  return {
    condition,
    label: labels[condition],
    tempC: Number.isFinite(current.temperature_2m) ? Math.round(current.temperature_2m) : null,
    windKmh: Number.isFinite(current.wind_speed_10m) ? Math.round(current.wind_speed_10m) : null,
    isDay: current.is_day === 1
  };
}

/**
 * Lightweight 60fps atmospheric particle loop for night stars, rain, and breeze wisps.
 */
export function mountAtmosphere(canvas, { timeOfDay, weather, reducedMotion }) {
  if (!canvas || reducedMotion) return () => {};
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const needStars = timeOfDay === "night";
  const needRain = weather === "rain";
  const needBreeze = weather === "breeze";
  if (!needStars && !needRain && !needBreeze) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return () => {};
  }

  let width = 0;
  let height = 0;
  let raf = 0;
  let last = performance.now();

  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: ((i * 73 + 19) % 100) / 100,
    y: ((i * 37 + 11) % 34) / 100,
    r: (i % 3) * 0.45 + 0.8,
    phase: i * 0.7
  }));

  const drops = Array.from({ length: 78 }, (_, i) => ({
    x: ((i * 97) % 1000) / 1000,
    y: ((i * 193) % 1000) / 1000,
    len: 10 + (i % 5) * 3,
    speed: 0.75 + (i % 4) * 0.14
  }));

  const leaves = Array.from({ length: 16 }, (_, i) => ({
    x: ((i * 149) % 1000) / 1000,
    y: 0.12 + ((i * 83) % 550) / 1000,
    speed: 0.045 + (i % 4) * 0.015,
    amp: 8 + (i % 3) * 5,
    phase: i * 1.1,
    hue: i % 2 === 0 ? "#f4c96b" : "#9bd19b"
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width && height) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    ctx.clearRect(0, 0, width, height);

    if (needStars) {
      for (const s of stars) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.0018 + s.phase));
        ctx.fillStyle = `rgba(255, 249, 224, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (needBreeze) {
      for (const leaf of leaves) {
        leaf.x += leaf.speed * dt;
        if (leaf.x > 1.05) leaf.x = -0.05;
        const px = leaf.x * width;
        const py = leaf.y * height + Math.sin(now * 0.0016 + leaf.phase) * leaf.amp;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(now * 0.002 + leaf.phase) * 0.5);
        ctx.fillStyle = timeOfDay === "night" ? "rgba(182, 218, 255, 0.45)" : leaf.hue;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (needRain) {
      ctx.strokeStyle = timeOfDay === "night" ? "rgba(176, 214, 255, 0.35)" : "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const drop of drops) {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * 0.14 * dt;
        if (drop.y > 1.04) {
          drop.y = -0.06;
          drop.x = (drop.x + 0.37) % 1;
        }
        if (drop.x < -0.05) drop.x += 1.1;
        const x = drop.x * width;
        const y = drop.y * height;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2.4, y + drop.len);
      }
      ctx.stroke();
    }

    raf = requestAnimationFrame(frame);
  }

  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
  };
}
