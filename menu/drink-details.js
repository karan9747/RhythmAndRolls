import profiles from './drink-profiles.js?v=photos1';

const dialog = document.querySelector('#drink-detail');
const closeButton = dialog.querySelector('.close-detail');
const nextButton = dialog.querySelector('.next-detail');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const toolbar = dialog.querySelector('.detail-tools');
const title = dialog.querySelector('#detail-name');
const price = dialog.querySelector('#detail-price');

function updatePinnedTitle() {
  if (!dialog.open) return;
  const hiddenBelowBar = Math.max(title.getBoundingClientRect().bottom, price.getBoundingClientRect().bottom) <= toolbar.getBoundingClientRect().bottom;
  toolbar.classList.toggle('show-summary', hiddenBelowBar);
}
dialog.addEventListener('scroll', updatePinnedTitle, {passive:true});
const sizeObserver = new ResizeObserver(updatePinnedTitle);
for (const element of [dialog, toolbar, title, price]) sizeObserver.observe(element);

let current;
let opener;

function write(id, text) {
  document.getElementById(id).textContent = text;
}

function display(row) {
  current = row;
  const name = row.querySelector('h4').textContent;
  const profile = profiles[name];
  const panel = row.closest('.panel');
  const group = row.closest('.group');
  const category = group.querySelector('h3').textContent;
  const description = row.querySelector('p')?.textContent;
  const serving = group.querySelector(':scope > div p')?.textContent;
  write('detail-name', name);
  write('detail-price', row.querySelector('.item > span').textContent);
  write('summary-name', name);
  write('summary-price', price.textContent);
  toolbar.classList.remove('show-summary');
  write('detail-category', panel.getAttribute('aria-label') + ' / ' + category);
  write('detail-story', profile.story);
  write('detail-tasting', profile.tasting);
  write('detail-pairing', profile.pairing);
  write('detail-spec-label', panel.id === 'cocktails' ? 'Ingredients' : 'The pour');
  write('detail-spec', panel.id === 'cocktails' ? description : [category, serving || description].join(' · '));
  const photo = dialog.querySelector('#detail-photo');
  photo.alt = profile.image.alt;
  photo.src = profile.image.file;
  dialog.scrollTop = 0;
}

function openDetail(button) {
  opener = button;
  const origin = button.getBoundingClientRect();
  display(button.closest('li'));
  dialog.showModal();
  const box = dialog.getBoundingClientRect();
  const x = origin.left + origin.width / 2 - box.left;
  const y = origin.top + origin.height / 2 - box.top;
  if (!reducedMotion.matches) {
    const radius = Math.hypot(Math.max(Math.abs(x), Math.abs(box.width-x)), Math.max(Math.abs(y), Math.abs(box.height-y)));
    dialog.animate([
      {clipPath: `circle(10px at ${x}px ${y}px)`},
      {clipPath: `circle(${radius+2}px at ${x}px ${y}px)`}
    ], {duration: 340, easing: 'cubic-bezier(.2,.75,.25,1)'});
  }
}

for (const title of document.querySelectorAll('.list li h4')) {
  const button = document.createElement('button');
  button.className = 'drink-info';
  button.type = 'button';
  button.setAttribute('aria-label', 'About ' + title.textContent);
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', dialog.id);
  button.innerHTML = '<span aria-hidden="true">i</span>';
  title.after(button);
  button.addEventListener('click', () => openDetail(button));
}
closeButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});
dialog.addEventListener('close', () => opener?.focus({preventScroll:true}));
let advancing = false;
nextButton.addEventListener('click', async () => {
  if (advancing) return;
  const previous = current;
  if (!reducedMotion.matches) {
    advancing = true;
    await nextButton.animate([
      {transform:'translateX(0)'}, {transform:'translateX(6px)'}, {transform:'translateX(0)'}
    ], {duration:170, easing:'ease-out'}).finished;
    advancing = false;
    if (!dialog.open || current !== previous) return;
  }
  const rows = Array.from(current.closest('.panel').querySelectorAll('li'));
  display(rows[(rows.indexOf(current) + 1) % rows.length]);
  closeButton.focus({preventScroll:true});
  if (!reducedMotion.matches) dialog.querySelector('article').animate([{opacity:.35},{opacity:1}],{duration:180});
});
