/**
 * ROLEX COSMOGRAPH DAYTONA — SCROLL-DRIVEN HOROLOGY ENGINE
 * Opens directly into scroll animation; story texts pop up at 20%+ milestones
 * and remain stationary (no text scrolling after pop-up).
 */

(function () {
  'use strict';

  const TOTAL_FRAMES = 240;
  const FRAME_PREFIX = 'frames/ezgif-frame-';
  const FRAME_EXT = '.jpg';

  const frameImages = new Array(TOTAL_FRAMES);
  let loadedCount = 0;
  let isReady = false;

  let currentFrame = 1;
  let targetFrame = 1;
  let viewMode = 'contain';
  let isPlaying = false;
  let playSpeed = 1;

  // DOM Elements
  const assetLoaderPill = document.getElementById('assetLoaderPill');
  const loaderPercent = document.getElementById('loaderPercent');
  const loaderStatus = document.getElementById('loaderStatus');

  const canvas = document.getElementById('watchCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const animationSection = document.getElementById('animationSection');
  const heroFadeHeader = document.getElementById('heroFadeHeader');
  const animCompleteCue = document.getElementById('animCompleteCue');
  const phaseLabel = document.getElementById('phaseLabel');
  const hudBadgeScroll = document.getElementById('hudBadgeScroll');
  const hudBadgeFrame = document.getElementById('hudBadgeFrame');
  const hudBadgeDeconstruct = document.getElementById('hudBadgeDeconstruct');

  const storyCards = Array.from(document.querySelectorAll('.story-popup-card'));
  const milestoneChips = Array.from(document.querySelectorAll('.milestone-chip'));

  // Bottom HUD
  const hudScrollPercent = document.getElementById('hudScrollPercent');
  const hudFrameCounter = document.getElementById('hudFrameCounter');
  const hudAngle = document.getElementById('hudAngle');
  const hudDeconstruct = document.getElementById('hudDeconstruct');
  const frameSlider = document.getElementById('frameSlider');
  const sliderFill = document.getElementById('sliderFill');
  const hudPlayBtn = document.getElementById('hudPlayBtn');
  const hudPlayIconPoly = document.getElementById('hudPlayIconPoly');
  const cinematicToggle = document.getElementById('cinematicToggle');
  const cinematicLabel = document.getElementById('cinematicLabel');
  const viewFitBtn = document.getElementById('viewFitBtn');
  const viewFitText = document.getElementById('viewFitText');
  const replayAnimBtn = document.getElementById('replayAnimBtn');
  const speedBtns = document.querySelectorAll('.speed-btn');

  // Audio Engine
  const audioToggle = document.getElementById('audioToggle');
  const audioLabel = document.getElementById('audioLabel');
  let audioCtx = null;
  let isAudioPlaying = false;
  let tickingTimer = null;
  let tickCount = 0;

  // Navigation Links
  const navBtns = document.querySelectorAll('.nav-btn');

  function getFrameUrl(index) {
    const padded = String(index).padStart(3, '0');
    return `${FRAME_PREFIX}${padded}${FRAME_EXT}`;
  }

  function getTrackScrollable() {
    if (!animationSection) return 1;
    return Math.max(1, animationSection.offsetHeight - window.innerHeight);
  }

  function scrollToProgress(progress, behavior = 'smooth') {
    const clamped = Math.min(1, Math.max(0, progress));
    const scrollY = clamped * getTrackScrollable();
    targetFrame = 1 + clamped * (TOTAL_FRAMES - 1);
    window.scrollTo({ top: scrollY, behavior });
    updateScrollDrivenUI(clamped, scrollY);
  }

  // --- 1. Non-Blocking Preloader & Background Frame Streaming ---
  function preloadImages() {
    const firstImg = new Image();
    firstImg.onload = () => {
      frameImages[0] = firstImg;
      loadedCount++;
      renderFrame(Math.round(currentFrame));
      updateProgress();
      startBatchLoading();
    };
    firstImg.onerror = () => {
      startBatchLoading();
    };
    firstImg.src = getFrameUrl(1);
  }

  function startBatchLoading() {
    const queue = [];
    for (let i = 2; i <= TOTAL_FRAMES; i++) {
      queue.push(i);
    }

    const CONCURRENCY = 14;
    let active = 0;

    function loadNext() {
      if (queue.length === 0 && active === 0) {
        onAllFramesLoaded();
        return;
      }

      while (active < CONCURRENCY && queue.length > 0) {
        const frameNum = queue.shift();
        active++;
        const img = new Image();
        const idx = frameNum - 1;

        img.onload = () => {
          frameImages[idx] = img;
          loadedCount++;
          active--;
          updateProgress();
          loadNext();
        };

        img.onerror = () => {
          active--;
          loadNext();
        };

        img.src = getFrameUrl(frameNum);
      }
    }

    loadNext();
  }

  function updateProgress() {
    const percent = Math.min(100, Math.floor((loadedCount / TOTAL_FRAMES) * 100));
    if (loaderPercent) loaderPercent.textContent = `${percent}%`;
    if (loaderStatus) loaderStatus.textContent = `STREAMING FRAMES [${loadedCount}/${TOTAL_FRAMES}]`;

    if (loadedCount >= TOTAL_FRAMES) {
      onAllFramesLoaded();
    }
  }

  function onAllFramesLoaded() {
    if (isReady) return;
    isReady = true;

    if (loaderPercent) loaderPercent.textContent = '100%';
    if (loaderStatus) loaderStatus.textContent = '240 FRAMES READY';

    setTimeout(() => {
      if (assetLoaderPill) {
        assetLoaderPill.classList.add('hidden');
      }
    }, 900);
  }

  // --- 2. Canvas Sizing & Rendering ---
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;

    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderFrame(Math.round(currentFrame));
  }

  window.addEventListener('resize', resizeCanvas);

  function renderFrame(frameNum) {
    const idx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(frameNum) - 1));
    const img = frameImages[idx];

    if (!img || !img.complete) {
      for (let offset = 1; offset < 30; offset++) {
        if (frameImages[idx - offset] && frameImages[idx - offset].complete) {
          drawToCanvas(frameImages[idx - offset]);
          return;
        }
        if (frameImages[idx + offset] && frameImages[idx + offset].complete) {
          drawToCanvas(frameImages[idx + offset]);
          return;
        }
      }
      return;
    }

    drawToCanvas(img);
  }

  function drawToCanvas(img) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const imgW = img.naturalWidth || 1920;
    const imgH = img.naturalHeight || 1080;
    const imgRatio = imgW / imgH;
    const screenRatio = w / h;

    let drawW, drawH;

    if (viewMode === 'contain') {
      if (screenRatio > imgRatio) {
        drawH = h;
        drawW = h * imgRatio;
      } else {
        drawW = w;
        drawH = w / imgRatio;
      }
    } else {
      if (screenRatio > imgRatio) {
        drawW = w;
        drawH = w / imgRatio;
      } else {
        drawH = h;
        drawW = h * imgRatio;
      }
    }

    const drawX = (w - drawW) / 2;
    const drawY = (h - drawH) / 2;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, imgW, imgH, drawX, drawY, drawW, drawH);
  }

  // --- 3. Animation Render Loop ---
  function animationLoop() {
    const diff = targetFrame - currentFrame;
    if (Math.abs(diff) > 0.02) {
      currentFrame += diff * 0.16;
      renderFrame(currentFrame);
      updateTelemetry(currentFrame);
    }

    if (isPlaying) {
      targetFrame += 0.55 * playSpeed;
      if (targetFrame > TOTAL_FRAMES) {
        targetFrame = 1;
        currentFrame = 1;
      }

      const progress = (targetFrame - 1) / (TOTAL_FRAMES - 1);
      const targetScroll = progress * getTrackScrollable();
      window.scrollTo({ top: targetScroll, behavior: 'instant' });
      updateScrollDrivenUI(progress, targetScroll);
    }

    requestAnimationFrame(animationLoop);
  }

  // --- 4. Scroll-Driven Pop-Up Story & Telemetry ---
  function updateScrollDrivenUI(progress, scrollY) {
    const percent = Math.min(100, Math.max(0, Math.round(progress * 100)));
    const trackScrollable = getTrackScrollable();

    if (hudBadgeScroll) hudBadgeScroll.textContent = `SCROLL ${percent}%`;
    if (hudScrollPercent) hudScrollPercent.textContent = `${percent}%`;

    // Opening hero fades cleanly before 20% scroll — zero vertical text scrolling
    if (heroFadeHeader) {
      const fade = Math.max(0, 1 - progress / 0.16);
      heroFadeHeader.style.opacity = fade;
      heroFadeHeader.style.pointerEvents = fade <= 0.05 ? 'none' : 'auto';
    }

    // Pop up story texts starting at 20%, keep each stationary once popped
    let latestCard = null;
    storyCards.forEach((card) => {
      const trigger = parseInt(card.dataset.triggerPercent, 10) || 20;
      const isUnlocked = percent >= trigger;
      card.classList.toggle('is-popped', isUnlocked);
      card.classList.remove('is-latest');
      if (isUnlocked) {
        latestCard = card;
      }
    });
    if (latestCard) {
      latestCard.classList.add('is-latest');
    }

    // Update milestone rail chips
    let activeChip = milestoneChips[0] || null;
    milestoneChips.forEach((chip) => {
      const chipPct = parseInt(chip.dataset.targetPercent, 10) || 0;
      const unlocked = percent >= chipPct;
      chip.classList.toggle('unlocked', unlocked);
      chip.classList.remove('active');
      if (unlocked) activeChip = chip;
    });
    if (activeChip) activeChip.classList.add('active');

    // Compact completion pill near end of animation track
    if (animCompleteCue) {
      if (progress >= 0.96 && scrollY <= trackScrollable + 150) {
        animCompleteCue.classList.add('visible');
      } else {
        animCompleteCue.classList.remove('visible');
      }
    }

    updateNavActive(scrollY);
  }

  function onScroll() {
    if (isPlaying) return;

    const scrollY = window.scrollY || document.documentElement.scrollTop;
    if (!animationSection) return;

    const trackScrollable = getTrackScrollable();
    const progress = Math.min(1, Math.max(0, scrollY / trackScrollable));

    if (scrollY <= trackScrollable) {
      targetFrame = 1 + progress * (TOTAL_FRAMES - 1);
    } else {
      targetFrame = TOTAL_FRAMES;
    }

    updateScrollDrivenUI(progress, scrollY);
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  // Clickable milestone chips (0%, 20%, 40%, 60%, 80%, 100%)
  milestoneChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      pauseAutoPlay();
      const targetPct = parseInt(chip.dataset.targetPercent, 10) || 0;
      scrollToProgress(targetPct / 100, 'smooth');
    });
  });

  // Smooth anchor scrolling across chapters
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href').slice(1);
      const targetEl = document.getElementById(id);
      if (!targetEl) return;
      e.preventDefault();
      pauseAutoPlay();
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  function updateNavActive() {
    const sections = [
      { id: 'animationSection', btn: navBtns[0] },
      { id: 'showcase-legend', btn: navBtns[1] },
      { id: 'showcase-anatomy', btn: navBtns[2] },
      { id: 'showcase-calibre', btn: navBtns[3] },
      { id: 'showcase-configurator', btn: navBtns[4] },
      { id: 'showcase-specs', btn: navBtns[5] }
    ];

    for (let i = sections.length - 1; i >= 0; i--) {
      const el = document.getElementById(sections[i].id);
      if (el && el.getBoundingClientRect().top <= 260) {
        navBtns.forEach((b) => b.classList.remove('active'));
        if (sections[i].btn) sections[i].btn.classList.add('active');
        break;
      }
    }
  }

  // --- 5. Telemetry & Phase Badges ---
  function updateTelemetry(frame) {
    const intFrame = Math.round(frame);
    const padded = String(intFrame).padStart(3, '0');

    let angle = 0;
    if (intFrame <= 85) {
      angle = Math.round((intFrame / 85) * 65);
    } else {
      angle = 65;
    }

    let deconstruct = 0;
    if (intFrame > 85) {
      deconstruct = Math.min(100, Math.round(((intFrame - 85) / (TOTAL_FRAMES - 85)) * 100));
    }

    if (hudBadgeFrame) hudBadgeFrame.textContent = `FRAME ${padded} / ${TOTAL_FRAMES}`;
    if (hudBadgeDeconstruct) hudBadgeDeconstruct.textContent = `${deconstruct}% DECONSTRUCTED`;

    if (phaseLabel) {
      if (intFrame <= 45) {
        phaseLabel.textContent = 'STAGE 01: ASSEMBLED CHRONOGRAPH';
      } else if (intFrame <= 90) {
        phaseLabel.textContent = 'STAGE 02: TACHYMETER & PROFILES';
      } else if (intFrame <= 145) {
        phaseLabel.textContent = 'STAGE 03: SAPPHIRE & DIAL DECOUPLING';
      } else if (intFrame <= 195) {
        phaseLabel.textContent = 'STAGE 04: CALIBRE 4130 EXPOSURE';
      } else {
        phaseLabel.textContent = 'STAGE 05: EXPLODED HOROLOGY ANATOMY';
      }
    }

    if (hudFrameCounter) hudFrameCounter.textContent = `${padded} / ${TOTAL_FRAMES}`;
    if (hudAngle) hudAngle.textContent = `${String(angle).padStart(3, '0')}°`;
    if (hudDeconstruct) hudDeconstruct.textContent = `${deconstruct}%`;

    if (frameSlider) frameSlider.value = intFrame;
    const fillPercent = ((intFrame - 1) / (TOTAL_FRAMES - 1)) * 100;
    if (sliderFill) sliderFill.style.width = `${fillPercent}%`;
  }

  if (frameSlider) {
    frameSlider.addEventListener('input', (e) => {
      pauseAutoPlay();
      const val = parseInt(e.target.value, 10);
      const progress = (val - 1) / (TOTAL_FRAMES - 1);
      scrollToProgress(progress, 'instant');
    });
  }

  // --- 6. Cinematic Autoplay Controller ---
  function toggleAutoPlay() {
    if (isPlaying) {
      pauseAutoPlay();
    } else {
      startAutoPlay();
    }
  }

  function startAutoPlay() {
    isPlaying = true;
    if (hudPlayIconPoly) hudPlayIconPoly.setAttribute('points', '6 4 10 4 10 20 6 20');
    if (cinematicToggle) cinematicToggle.classList.add('active');
    if (cinematicLabel) cinematicLabel.textContent = 'PAUSE';
  }

  function pauseAutoPlay() {
    isPlaying = false;
    if (hudPlayIconPoly) hudPlayIconPoly.setAttribute('points', '8 5 19 12 8 19 8 5');
    if (cinematicToggle) cinematicToggle.classList.remove('active');
    if (cinematicLabel) cinematicLabel.textContent = 'CINEMATIC';
  }

  if (hudPlayBtn) hudPlayBtn.addEventListener('click', toggleAutoPlay);
  if (cinematicToggle) cinematicToggle.addEventListener('click', toggleAutoPlay);

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      speedBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      playSpeed = parseFloat(btn.dataset.speed);
    });
  });

  if (viewFitBtn) {
    viewFitBtn.addEventListener('click', () => {
      if (viewMode === 'contain') {
        viewMode = 'cover';
        if (viewFitText) viewFitText.textContent = 'VIEW: COVER';
      } else {
        viewMode = 'contain';
        if (viewFitText) viewFitText.textContent = 'VIEW: CONTAIN';
      }
      renderFrame(currentFrame);
    });
  }

  if (replayAnimBtn) {
    replayAnimBtn.addEventListener('click', () => {
      pauseAutoPlay();
      scrollToProgress(0, 'smooth');
    });
  }

  // --- 7. "Inspect in 3D" Buttons (from Anatomy Section) ---
  const jumpFrameBtns = document.querySelectorAll('.jump-frame-btn');
  jumpFrameBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      pauseAutoPlay();
      const targetF = parseInt(btn.dataset.targetFrame, 10);
      const progress = (targetF - 1) / (TOTAL_FRAMES - 1);
      scrollToProgress(progress, 'smooth');
    });
  });

  // --- 8. Phase 2 One-Shot 20% Viewport Reveal (Static After Pop-Up) ---
  function initShowcaseReveals() {
    const targets = document.querySelectorAll(
      '#detailsShowcase .section-header-center, ' +
      '#detailsShowcase .premium-card, ' +
      '#detailsShowcase .anatomy-card, ' +
      '#detailsShowcase .calibre-hero-split, ' +
      '#detailsShowcase .embedded-configurator-box, ' +
      '#detailsShowcase .specs-master-col'
    );

    targets.forEach((el) => el.classList.add('reveal-at-20'));

    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
            entry.target.classList.add('is-revealed');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: [0.2] }
    );

    targets.forEach((el) => observer.observe(el));
  }

  // --- 9. Web Audio Mechanical Escapement ---
  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playMechanicalTick() {
    if (!audioCtx || !isAudioPlaying) return;

    try {
      const now = audioCtx.currentTime;
      tickCount++;
      const isTic = tickCount % 2 === 0;

      const freq = isTic ? 3400 : 3100;

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(8, now);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.025);

      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.035);

      const springOsc = audioCtx.createOscillator();
      const springGain = audioCtx.createGain();
      springOsc.type = 'sine';
      springOsc.frequency.setValueAtTime(isTic ? 1750 : 1600, now);
      springGain.gain.setValueAtTime(0.012, now);
      springGain.gain.exponentialRampToValueAtTime(0.00001, now + 0.05);

      springOsc.connect(springGain);
      springGain.connect(audioCtx.destination);

      springOsc.start(now);
      springOsc.stop(now + 0.06);
    } catch (err) {
      console.warn('Audio tick error:', err);
    }
  }

  function toggleAudio() {
    initAudio();
    isAudioPlaying = !isAudioPlaying;

    if (isAudioPlaying) {
      audioToggle.classList.add('playing');
      audioToggle.classList.add('active');
      audioLabel.textContent = 'SOUND: ON (4Hz)';
      tickingTimer = setInterval(playMechanicalTick, 125);
    } else {
      audioToggle.classList.remove('playing');
      audioToggle.classList.remove('active');
      audioLabel.textContent = 'SOUND: OFF';
      if (tickingTimer) {
        clearInterval(tickingTimer);
        tickingTimer = null;
      }
    }
  }

  if (audioToggle) audioToggle.addEventListener('click', toggleAudio);

  // --- 10. Embedded Configurator & Inline Allocation Form ---
  const pageConfigDialTint = document.getElementById('pageConfigDialTint');
  const pageConfigTitle = document.getElementById('pageConfigTitle');
  const pageConfigSubtitle = document.getElementById('pageConfigSubtitle');
  const pageConfigPrice = document.getElementById('pageConfigPrice');

  const configState = {
    dial: 'Sunray Emerald',
    alloy: '18 ct Yellow Gold',
    bracelet: 'Oyster 18K Solid Gold',
    basePrice: 41500
  };

  const cfgButtons = document.querySelectorAll('.cfg-btn');
  cfgButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;

      btn.parentElement.querySelectorAll('.cfg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      if (type === 'dial') {
        const tint = btn.dataset.tint;
        if (pageConfigDialTint) {
          pageConfigDialTint.className = 'config-dial-tint ' + (tint !== 'none' ? tint : '');
        }
        configState.dial = btn.querySelector('span:last-child').textContent;
      } else if (type === 'alloy') {
        configState.alloy = btn.querySelector('span:last-child').textContent;
        if (btn.dataset.price) {
          configState.basePrice = parseInt(btn.dataset.price, 10);
        }
      } else if (type === 'bracelet') {
        configState.bracelet = btn.querySelector('span:last-child').textContent;
      }

      if (pageConfigTitle) pageConfigTitle.textContent = `Daytona ${configState.alloy}`;
      if (pageConfigSubtitle) pageConfigSubtitle.textContent = `${configState.dial} Dial • ${configState.bracelet}`;
      if (pageConfigPrice) pageConfigPrice.innerHTML = `$${configState.basePrice.toLocaleString()} <span class="tax-note">MSRP (Excl. VAT)</span>`;
    });
  });

  const inquiryForm = document.getElementById('inquiryForm');
  const inquiryFeedback = document.getElementById('inquiryFeedback');
  if (inquiryForm && inquiryFeedback) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      inquiryFeedback.textContent =
        `Thank you. Your ${configState.alloy} (${configState.dial}) inquiry has been registered with our Geneva Private Client Desk.`;
      inquiryFeedback.classList.add('visible');
      inquiryForm.reset();
    });
  }

  // --- Initialize Application ---
  function init() {
    resizeCanvas();
    preloadImages();
    initShowcaseReveals();
    onScroll();
    updateTelemetry(currentFrame);
    requestAnimationFrame(animationLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
