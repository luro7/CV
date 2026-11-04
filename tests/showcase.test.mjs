import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../src/render.mjs';
import vm from 'node:vm';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('Udacity certificates appear first and link to their official verification pages', () => {
  const site = JSON.parse(readFileSync(resolve(root, 'content/site.json'), 'utf8'));
  const html = render(site);
  const firstThree = site.certifications.slice(0, 3);
  assert.deepEqual(firstThree.map(item => item.title), ['Data Scientist', 'Data Analyst', 'TQ Physical AI']);
  assert.deepEqual(firstThree.map(item => item.credentialUrl), [
    'https://www.udacity.com/certificate/e/60f03d14-d15c-11f1-b341-cbf59feb2873',
    'https://www.udacity.com/certificate/e/f3357bee-cd6a-11f1-8e57-af708f98066f',
    'https://www.udacity.com/certificate/e/fe6d913c-cd64-11f1-a2f6-9f197f889d6c'
  ]);
  for (const item of firstThree) {
    assert.equal(item.institution, 'Udacity');
    assert.match(item.credentialUrl, /^https:\/\/www\.udacity\.com\/certificate\/e\/[a-f0-9-]+$/);
    assert.match(item.image, /udacity-[a-z-]+\.(?:svg|png)$/);
    assert.ok(existsSync(resolve(root, 'public', '.' + item.image)));
    assert.ok(html.includes('href="' + item.credentialUrl + '"'));
    assert.ok(html.includes('src="' + item.image + '"'));
  }
  assert.equal((html.match(/data-credential-provider="udacity"/g) || []).length, 3);
  assert.ok(html.indexOf('data-credential-provider="udacity"') < html.indexOf('data-credential-provider="skillsoft"'));
});

test('project showcase stays unnumbered and owns its layout', () => {
  const template = readFileSync(resolve(root, 'src/templates/cards/project.html'), 'utf8');
  const css = readFileSync(resolve(root, 'public/css/project-showcase.css'), 'utf8');

  assert.ok(template.includes('project-card-media'));
  assert.ok(template.includes('project-card-content'));
  assert.ok(template.includes('data-open-project-gallery'));
  assert.ok(!template.includes('data-project-case'));
  assert.ok(!/project-(?:number|index)|\{\{(?:number|index)\}\}/i.test(template));
  assert.ok(css.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'));
  assert.ok(css.includes('object-fit: contain'));
  assert.ok(css.includes('@media (max-width: 860px)'));
});

test('android project preview uses multiple screenshots instead of a tiny isolated phone', () => {
  const script = readFileSync(resolve(root, 'public/js/modules/project-showcase.js'), 'utf8');
  const css = readFileSync(resolve(root, 'public/css/project-showcase.css'), 'utf8');

  assert.ok(script.includes("card.dataset.projectCategory !== 'android'"));
  assert.ok(script.includes('project-phone-strip'));
  assert.ok(css.includes('.project-phone-strip'));
  assert.ok(css.includes('.project-phone-shot'));
});

test('credential cards give each badge equal space in a responsive wallet layout', () => {
  const template = readFileSync(resolve(root, 'src/templates/cards/certification.html'), 'utf8');
  const css = readFileSync(resolve(root, 'public/css/credential-wall.css'), 'utf8');

  assert.ok(template.includes('class="credential-preview"'));
  assert.ok(template.includes('class="credential-info"'));
  assert.ok(template.includes('class="credential-actions"'));
  assert.ok(!template.includes('credential-card-link'));
  assert.ok(css.includes('grid-template-columns:165px minmax(0,1fr)'));
  assert.ok(css.includes('min-height:245px'));
  assert.ok(css.includes('max-width:150px'));
  assert.ok(css.includes('grid-template-columns:126px minmax(0,1fr)'));
  assert.ok(!css.includes('rotate(-3deg)'));
  assert.ok(!css.includes('.skillsoft-card-preview'));
});

test('Skillsoft cards use local artwork and reserve embeds for the details dialog', () => {
  const script = readFileSync(resolve(root, 'public/js/modules/credentials.js'), 'utf8');
  const renderer = readFileSync(resolve(root, 'src/render.mjs'), 'utf8');
  const main = readFileSync(resolve(root, 'public/js/main.js'), 'utf8');
  const headers = readFileSync(resolve(root, 'public/_headers'), 'utf8');
  const layout = readFileSync(resolve(root, 'src/templates/layout.html'), 'utf8');
  const styles = readFileSync(resolve(root, 'public/css/credential-wall.css'), 'utf8');
  const site = JSON.parse(readFileSync(resolve(root, 'content/site.json'), 'utf8'));
  const assets = JSON.parse(readFileSync(resolve(root, 'content/credential-assets.json'), 'utf8'));
  const skillsoftCredentials = site.certifications.filter(item => item.credentialUrl.includes('skillsoft.digitalbadges.skillsoft.com'));

  assert.equal(skillsoftCredentials.length, 7);
  assert.equal(Object.keys(assets.skillsoft).length, 7);
  for (const item of skillsoftCredentials) {
    const id = new URL(item.credentialUrl).pathname.split('/').filter(Boolean).at(0);
    const asset = assets.skillsoft[id];
    assert.match(asset || '', /^\/assets\/credentials\/[a-z0-9-]+\.png$/);
    assert.ok(existsSync(resolve(root, 'public', '.' + asset)), 'Missing local Skillsoft badge: ' + item.title);
  }

  assert.ok(renderer.includes('credentialAssets.skillsoft?.[credentialId]'));
  assert.ok(script.includes('skillsoftEmbedUrl'));
  assert.ok(script.includes('/embed/${encodeURIComponent(credentialId)}'));
  assert.ok(script.includes('dialogFrame.src = embedUrl'));
  assert.ok(script.includes('dialog.showModal()'));
  assert.ok(!script.includes("createElement('iframe')"));
  assert.ok(!script.includes('skillsoft-card-preview'));
  assert.ok(main.includes('initCredentials'));
  assert.ok(headers.includes('frame-src https://skillsoft.digitalbadges.skillsoft.com'));
  assert.ok(!headers.includes('https://api.accredible.com'));
  assert.ok(layout.includes('id="credential-dialog"'));
  assert.ok(layout.includes('data-credential-dialog-frame'));
  assert.ok(styles.includes('.credential-dialog-frame-wrap iframe'));

  const documentHtml = render(site);
  assert.equal((documentHtml.match(/<iframe\b/g) || []).length, 2, 'Only credential details and the location map may contain iframes');
  assert.match(documentHtml, /<iframe class="location-map" data-map-src="https:\/\/www.google.com\/maps\?/);
  assert.equal((documentHtml.match(/data-credential-provider="skillsoft"/g) || []).length, 7);
  for (const asset of Object.values(assets.skillsoft)) assert.ok(documentHtml.includes('src="' + asset + '"'));
});

test('optional gallery wraps photo navigation at both ends', () => {
  const source = readFileSync(resolve(root, 'public/js/project-gallery.js'), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(source.replaceAll('export function', 'function'), context);
  assert.equal(context.galleryPhotoIndex(-1,3),2);
  assert.equal(context.galleryPhotoIndex(3,3),0);
  assert.equal(context.galleryPhotoIndex(1,3),1);
});
test('project gallery does not lengthen the page or capture page scrolling', () => {
  const script = readFileSync(resolve(root, 'public/js/project-gallery.js'), 'utf8');
  assert.ok(script.includes('dialog.showModal()'));
  assert.ok(!script.includes("addEventListener('scroll'"));
  assert.ok(!script.includes('journey.style.height'));
});

test('portfolio feature styles are owned by their modules instead of patch stylesheets', () => {
  const layout = readFileSync(resolve(root, 'src/templates/layout.html'), 'utf8');

  assert.equal(existsSync(resolve(root, 'public/css/portfolio-layout-fix.css')), false);
  assert.equal(existsSync(resolve(root, 'public/css/gallery-premium.css')), false);
  assert.equal(existsSync(resolve(root, 'public/css/skillsoft-badges.css')), false);
  assert.equal(existsSync(resolve(root, 'public/js/modules/credential-badges.js')), false);
  assert.ok(layout.includes('/css/project-showcase.css'));
  assert.ok(layout.includes('/css/credential-wall.css'));
});

test('decorative section numbering is absent and the capability inspector has a mobile-safe layout', () => {
  const site = JSON.parse(readFileSync(resolve(root, 'content/site.json'), 'utf8'));
  const capabilityScript = readFileSync(resolve(root, 'public/js/modules/capability-map.js'), 'utf8');
  const capabilityCss = readFileSync(resolve(root, 'public/css/capability-map.css'), 'utf8');
  const companyTemplate = readFileSync(resolve(root, 'src/templates/cards/career-company.html'), 'utf8');
  const careerLinkTemplate = readFileSync(resolve(root, 'src/templates/shared/career-link.html'), 'utf8');

  assert.ok(site.expertise.every(group => !('number' in group)));
  assert.ok(!capabilityScript.includes('group.number'));
  assert.ok(!companyTemplate.includes('career-number'));
  assert.ok(!careerLinkTemplate.includes('career-link-number'));
  assert.ok(capabilityCss.includes('@media(max-width:1000px)'));
  assert.ok(capabilityCss.includes('.capability-clear{justify-self:stretch'));
  assert.ok(capabilityCss.includes('overflow-wrap:anywhere'));
});

test('career is rendered as continuous static company sections with native role disclosures', () => {
  const renderer = readFileSync(resolve(root, 'src/render.mjs'), 'utf8');
  const companyTemplate = readFileSync(resolve(root, 'src/templates/cards/career-company.html'), 'utf8');
  const roleTemplate = readFileSync(resolve(root, 'src/templates/cards/experience.html'), 'utf8');
  const indicator = readFileSync(resolve(root, 'public/js/modules/career-timeline.js'), 'utf8');

  assert.ok(renderer.includes("'cards/career-company'"));
  assert.ok(renderer.includes("'shared/career-link'"));
  assert.ok(companyTemplate.includes('class="career-company"'));
  assert.ok(companyTemplate.includes('id="{{companyId}}"'));
  assert.ok(roleTemplate.includes('<details class="career-role-details" {{openState}}>'));
  assert.ok(!indicator.includes('touchstart'));
  assert.ok(!indicator.includes('wheel'));
  assert.ok(!indicator.includes('scrollTo'));
  assert.ok(!indicator.includes('.hidden'));
  const careerCss = readFileSync(resolve(root, 'public/css/experience-timeline.css'), 'utf8');
  assert.ok(careerCss.includes('.career-roles{padding-inline:0;min-width:0}'));
  assert.ok(careerCss.includes('padding-inline:clamp(1.25rem,2.5vw,2rem)'));
  assert.ok(careerCss.includes('.career-roles .career-role-details{display:block;min-width:0}'));
});
