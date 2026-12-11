const navigation = document.querySelector('nav');
const links = Array.from(navigation.querySelectorAll('a'));
const panels = Array.from(document.querySelectorAll('.panel'));

function selectCategory(scroll) {
  const active = panels.find(panel => '#' + panel.id === location.hash) || panels[0];
  for (const panel of panels) {
    panel.hidden = panel !== active;
    panel.classList.toggle('enter', panel === active);
  }
  for (const link of links) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (scroll) active.scrollIntoView({block: 'start'});
}

navigation.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  selectCategory(true);
});
window.addEventListener('hashchange', () => selectCategory(true));
selectCategory(Boolean(location.hash));
