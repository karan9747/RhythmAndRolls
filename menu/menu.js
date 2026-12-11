const navigation = document.querySelector('nav');
const links = Array.from(navigation.querySelectorAll('a'));
const panels = Array.from(document.querySelectorAll('.panel'));

const bar = document.querySelector('.menu-bar');
const list = document.querySelector('.list');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function measureBar() {
  document.documentElement.style.setProperty('--bar-height', bar.offsetHeight + 'px');
}
measureBar();
new ResizeObserver(measureBar).observe(bar);

// Keep enough scrollable space when switching from a long list to a short one.
function releaseScrollSpace() {
  if (!list.style.minHeight) return;
  const top = list.getBoundingClientRect().top;
  list.style.minHeight = top < 0 ? Math.ceil(innerHeight - top) + 'px' : '';
}
window.addEventListener('scroll', releaseScrollSpace, {passive: true});

function selectCategory(scroll, animate = false) {
  const active = panels.find(panel => '#' + panel.id === location.hash) || panels[0];
  if (scroll && list.getBoundingClientRect().top < 0) {
    list.style.minHeight = Math.ceil(innerHeight - list.getBoundingClientRect().top) + 'px';
  }
  for (const panel of panels) {
    panel.hidden = panel !== active;
    panel.classList.toggle('enter', panel === active);
  }
  for (const link of links) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (scroll) {
    const top = list.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(list).paddingTop) - bar.offsetHeight - 12;
    window.scrollTo({top, behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant'});
  }
}

navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  selectCategory(true, true);
});
window.addEventListener('hashchange', () => selectCategory(true));
selectCategory(Boolean(location.hash));
