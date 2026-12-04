(() => {
  'use strict';

  function initNavigation(root) {
    const nav = root.querySelector('#navigation');
    const menu = root.querySelector('.menu-toggle');
    const links = [...root.querySelectorAll('#navigation a, .header-cta')];
    const setMenu = open => {
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      nav.classList.toggle('open', open);
    };

    function openDisclosures(target) {
      let disclosure = target?.closest('details');
      while (disclosure) {
        disclosure.open = true;
        disclosure = disclosure.parentElement.closest('details');
      }
    }

    function syncLocation() {
      const target = document.getElementById(location.hash.slice(1));
      openDisclosures(target);
      const section = target?.closest('.member-profile')
        ? 'team' : target?.closest('main > section, footer')?.id || 'home';
      for (const link of links) {
        if (link.hash === '#' + section) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }

    menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        setMenu(false);
        menu.focus();
      }
    });
    root.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.defaultPrevented) return;
      openDisclosures(document.getElementById(link.hash.slice(1)));
      if (links.includes(link)) setMenu(false);
    });
    window.addEventListener('hashchange', syncLocation);
    syncLocation();
  }

  function initAbout(root) {
    const tabs = [...root.querySelectorAll('.about-tabs [role="tab"]')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    function activate(index) {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
      });
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index));
      tab.addEventListener('keydown', event => {
        let next;
        switch (event.key) {
          case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
          case 'ArrowRight': next = (index + 1) % tabs.length; break;
          case 'Home': next = 0; break;
          case 'End': next = tabs.length - 1; break;
          default: return;
        }
        event.preventDefault();
        activate(next);
        tabs[next].focus();
      });
    });
  }

  function initSteps(root, motion) {
    const demo = root.querySelector('[data-step-demo]');
    const list = demo.querySelector('.how-steps');
    const items = [...list.children];
    const toggle = demo.querySelector('[data-step-toggle]');
    let revealed = 0;
    let interval;
    let visible = false;
    let paused = false;

    function renderSteps() {
      const sequenced = !motion.matches;
      list.toggleAttribute('data-sequenced', sequenced);
      items.forEach((item, index) => {
        item.toggleAttribute('data-revealed', sequenced && index < revealed);
        if (sequenced && index === revealed - 1) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
    }
    function syncPlayback() {
      clearInterval(interval);
      toggle.hidden = motion.matches;
      toggle.textContent = paused ? 'Play steps' : 'Pause steps';
      renderSteps();
      if (!visible || paused || motion.matches || document.hidden) return;
      interval = setInterval(() => {
        revealed = (revealed + 1) % (items.length + 1);
        renderSteps();
      }, 1000);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }, { threshold: 0.2 });
    observer.observe(demo);
    toggle.addEventListener('click', () => {
      paused = !paused;
      syncPlayback();
    });
    document.addEventListener('visibilitychange', syncPlayback);
    motion.addEventListener('change', syncPlayback);
    syncPlayback();
  }

  function initFeatures(root, motion) {
    const carousel = root.querySelector('[data-features-carousel]');
    const track = carousel.querySelector('.feature-track');
    const [first, second] = track.children;
    const prev = carousel.querySelector('[data-feature-prev]');
    const next = carousel.querySelector('[data-feature-next]');
    const progress = carousel.querySelector('progress');

    function update() {
      const max = track.scrollWidth - track.clientWidth;
      prev.hidden = next.hidden = progress.hidden = max < 2;
      prev.disabled = track.scrollLeft < 2;
      next.disabled = max - track.scrollLeft < 2;
      progress.value = max > 0 ? 100 * track.scrollLeft / max : 0;
    }
    function advance(direction) {
      track.scrollBy({
        left: direction * (second.offsetLeft - first.offsetLeft),
        behavior: motion.matches ? 'instant' : 'smooth',
      });
    }
    prev.addEventListener('click', () => advance(-1));
    next.addEventListener('click', () => advance(1));
    track.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(track);
    update();
  }

  function initDemoVideo(root) {
    const frame = root.querySelector('iframe[data-autoplay-src]');
    if (!frame) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio <= 0.5) return;
      frame.src = frame.dataset.autoplaySrc;
      observer.disconnect();
    }, { threshold: 0.51 });
    observer.observe(frame);
  }

  function initProfileEffects(root, motion) {
    let timer;
    let active;
    let fullText;

    function start() {
      clearTimeout(timer);
      if (active) {
        active.textContent = fullText;
        active.classList.remove('is-typing');
      }
      active = root.querySelector('.member-profile:target [data-typewriter]');
      if (!active) return;
      const roles = JSON.parse(active.dataset.typewriter);
      fullText = roles.join(' & ');
      if (motion.matches) return;

      let role = 0;
      let characters = 0;
      let deleting = false;
      active.textContent = '';
      active.classList.add('is-typing');

      function tick() {
        const word = roles[role];
        characters += deleting ? -1 : 1;
        active.textContent = word.slice(0, characters);
        if (characters === word.length) {
          if (roles.length === 1) {
            active.classList.remove('is-typing');
            return;
          }
          deleting = true;
          timer = setTimeout(tick, 1500);
        } else if (characters === 0) {
          role = (role + 1) % roles.length;
          deleting = false;
          timer = setTimeout(tick, 240);
        } else {
          timer = setTimeout(tick, deleting ? 30 : 60);
        }
      }
      timer = setTimeout(tick, 320);
    }
    window.addEventListener('hashchange', start);
    motion.addEventListener('change', start);
    start();
  }

  function init(root = document) {
    if (!root.querySelector('#navigation')) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    initNavigation(root);
    initAbout(root);
    initSteps(root, motion);
    initFeatures(root, motion);
    initDemoVideo(root);
    initProfileEffects(root, motion);
  }

  window.MyHealthSite = { init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
