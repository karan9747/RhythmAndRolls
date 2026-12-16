// Scroll through the existing Pexels clip (8242751), encoded with independent frames.
(() => {
  const art = document.querySelector('.scroll-art');
  const video = art.querySelector('.scroll-video');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fps = 30000 / 1001;
  let position, target = 0, lastTime = 0, frame = 0, dirty = true;
  let ready = false, requested = -1;

  function schedule() {
    if (!frame && !document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
  }
  function measure() {
    dirty = true;
    schedule();
  }
  function draw(now) {
    frame = 0;
    if (reduced.matches) return;
    if (dirty) {
      const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      target = Math.min(1, Math.max(0, scrollY / distance));
      dirty = false;
    }
    // Time-based easing stays consistent on both 60 Hz and high-refresh displays.
    const dt = lastTime ? Math.min(40, now - lastTime) : 16;
    if (position === undefined) position = target;
    position += (target - position) * (1 - Math.exp(-dt / 85));
    if (Math.abs(target - position) < 0.0003) position = target;
    lastTime = position === target ? 0 : now;

    if (ready && Number.isFinite(video.duration)) {
      video.style.setProperty('--video-pan', (3 - 6 * position) + '%');
      const index = Math.round(position * (Math.round(video.duration * fps) - 1));
      // Coalesce input during a seek. Only the newest frame matters when it finishes.
      if (!video.seeking && index !== requested) {
        video.currentTime = (index + 0.25) / fps;
        requested = index;
      }
    } else {
      const clamp = n => Math.max(0, Math.min(1, n));
      art.style.setProperty('--pour-angle', 65 * clamp(position / .42) + 'deg');
      art.style.setProperty('--pour-stream', clamp((position - .34) / .10));
      art.style.setProperty('--pour-fill', clamp((position - .40) / .44));
    }
    if (position !== target) schedule();
  }
  let loading = false;
  async function configure() {
    if (reduced.matches) return;
    measure();
    if (loading || video.hasAttribute('src')) return;
    loading = true;
    const url = innerWidth <= 760 ? '/pour-768.mp4' : '/pour-1280.mp4';
    try {
      // Keep seeks local even when the server does not handle byte ranges.
      const response = await fetch(url);
      if (!response.ok) throw new Error('Video unavailable');
      video.src = URL.createObjectURL(await response.blob());
    } catch {
      video.src = url;
    }
  }
  video.addEventListener('loadeddata', () => {
    ready = true;
    art.classList.add('video-ready');
    measure();
  });
  video.addEventListener('seeked', schedule);
  video.addEventListener('error', () => {
    ready = false;
    art.classList.remove('video-ready');
    measure();
  });
  addEventListener('scroll', measure, {passive:true});
  addEventListener('resize', measure);
  addEventListener('pageshow', measure);
  document.addEventListener('visibilitychange', measure);
  reduced.addEventListener('change', configure);
  configure();
})();
