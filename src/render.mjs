import { readFileSync } from 'node:fs';
import { localizeHtml } from '../scripts/localize.mjs';

const templates = new URL('./templates/', import.meta.url);
const credentialAssets = JSON.parse(readFileSync(new URL('../content/credential-assets.json', import.meta.url), 'utf8'));

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

function template(name, values) {
  return readFileSync(new URL(name + '.html', templates), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error('Missing ' + key + ' in ' + name);
    return values[key];
  });
}

const escaped = object => Object.fromEntries(
  Object.entries(object)
    .filter(([, value]) => typeof value === 'string')
    .map(([key, value]) => [key, escapeHtml(value)])
);

const localizedObject = (object, t) => Object.fromEntries(
  Object.entries(object)
    .filter(([, value]) => typeof value === 'string')
    .map(([key, value]) => [key, escapeHtml(t(value))])
);

const tags = (values, t) => values.map(value => '<li>' + escapeHtml(t(value)) + '</li>').join('');
const paragraphs = (items, t) => items.map(text => '<p>' + escapeHtml(t(text)) + '</p>').join('');
const screenshotsFor = item => {
  const screenshots = item.screenshots || [];
  for (const shot of screenshots) {
    if (!/^\/assets\/projects\/[a-z0-9-]+\.png$/.test(shot.image || '')) throw new Error('Invalid project screenshot: ' + item.name);
    if (shot.orientation && !['portrait', 'landscape'].includes(shot.orientation)) throw new Error('Invalid project screenshot orientation: ' + item.name);
  }
  return screenshots;
};
export function render(site, { language = 'en', translations = {} } = {}) {
  const linkedIn = new URL(site.linkedin);
  const siteUrl = new URL(site.siteUrl);
  const spanish = language === 'es';
  const t = value => spanish ? (translations[value] || value) : value;

  if (linkedIn.protocol !== 'https:' || linkedIn.hostname !== 'www.linkedin.com') {
    throw new Error('Invalid LinkedIn URL');
  }
  if (siteUrl.protocol !== 'https:') throw new Error('siteUrl must use HTTPS');
  if (!/^\/assets\/[a-z0-9-]+\.png$/.test(site.cvPortrait || '')) {
    throw new Error('Invalid CV portrait path');
  }

  const pagePath = spanish ? '/es/' : '/';
  const pageUrl = siteUrl.origin + pagePath;
  const pageTitle = spanish
    ? 'Lucas Rosat | Ingeniería de Datos, BI, SQL y Automatización con IA'
    : 'Lucas Rosat | Data Engineering, BI, SQL & AI Automation';
  const pageDescription = spanish
    ? (translations[site.description] || site.description)
    : site.description;

  const base = {
    ...escaped(site),
    htmlLang: language,
    siteUrl: escapeHtml(siteUrl.origin),
    pageUrl: escapeHtml(pageUrl),
    canonicalUrl: escapeHtml(pageUrl),
    pageTitle: escapeHtml(pageTitle),
    pageDescription: escapeHtml(pageDescription),
    ogLocale: spanish ? 'es_AR' : 'en_US',
    currentLanguage: spanish ? 'ES' : 'EN',
    nextLanguage: spanish ? 'EN' : 'ES',
    languageName: spanish ? 'English' : 'Español',
    languageTarget: spanish ? '/' : '/es/',
    languageLabel: spanish ? 'Switch to English' : 'Cambiar a español',
    year: new Date().getFullYear()
  };

  const companies = new Map();
  for (const item of site.experience) {
    if (!companies.has(item.company)) companies.set(item.company, []);
    companies.get(item.company).push(item);
  }
  const careerCompanies = [...companies].map(([company, roles]) => {
    const latest = roles[0].date.split(' — ');
    const earliest = roles.at(-1).date.split(' — ');
    const firstYear = earliest[0].match(/\d{4}/)?.[0] || earliest[0];
    const lastYear = roles.some(item => item.current) ? t('Present') :
      (latest[1] || latest[0]).match(/\d{4}/)?.[0] || latest[0];
    return {
      company: escapeHtml(company),
      companyId: 'career-' + roles[0].id,
      period: escapeHtml(t(roles.at(-1).date).split(' — ')[0] + ' — ' +
        (t(roles[0].date).split(' — ')[1] || t(roles[0].date))),
      years: escapeHtml(firstYear === lastYear ? firstYear : firstYear + ' — ' + lastYear),
      roles: roles.map(item => template('cards/experience', {
        ...localizedObject(item, t),
        tools: tags(item.tools, t),
        points: item.points.map((point, index) => {
          const area = item.focusAreas?.[index];
          const label = area ? '<strong>' + escapeHtml(t(area)) + '</strong>' : '';
          return '<li>' + label + escapeHtml(t(point)) + '</li>';
        }).join(''),
        toolData: escapeHtml(item.tools.join('|')),
        experienceId: escapeHtml(item.id),
        openState: item.current ? 'open' : '',
        currentBadge: item.current ? '<span class="current-badge">' + escapeHtml(t('Current')) + '</span>' : ''
      })).join('\n')
    };
  });
  const experienceCards = careerCompanies.map(company => template('cards/career-company', company)).join('\n');
  const careerLinks = careerCompanies.map(company => template('shared/career-link', company)).join('\n');

  const educationCards = site.education.map(item =>
    template('cards/education', localizedObject(item, t))
  ).join('\n');

  const certificationCards = site.certifications.map(item => {
    const url = new URL(item.credentialUrl);
    if (url.protocol !== 'https:' || !['www.credly.com', 'skillsoft.digitalbadges.skillsoft.com', 'www.udacity.com'].includes(url.hostname)) {
      throw new Error('Invalid credential URL');
    }

    const credentialProvider = url.hostname === 'skillsoft.digitalbadges.skillsoft.com' ? 'skillsoft' : url.hostname === 'www.udacity.com' ? 'udacity' : 'credly';
    const credentialId = credentialProvider === 'skillsoft'
      ? (url.pathname.split('/').filter(Boolean).at(0) || '')
      : credentialProvider === 'udacity'
        ? (url.pathname.split('/').filter(Boolean).at(-1) || '')
        : '';
    if (credentialProvider === 'skillsoft' && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(credentialId)) {
      throw new Error('Invalid Skillsoft credential ID');
    }

    if (credentialProvider === 'udacity' && !/^\/certificate\/e\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(url.pathname)) {
      throw new Error('Invalid Udacity certificate URL');
    }
    const credentialImage = credentialProvider === 'skillsoft'
      ? credentialAssets.skillsoft?.[credentialId]
      : item.image;
    if (!/^\/assets\/credentials\/[a-z0-9-]+\.(?:png|svg)$/.test(credentialImage || '')) {
      throw new Error('Missing or invalid credential artwork: ' + item.title);
    }
    const credentialArt = '<div class="credential-art"><img src="' + escapeHtml(credentialImage) + '" alt="" width="400" height="400" loading="lazy" decoding="async"></div>';

    const credentialAction = credentialProvider === 'skillsoft'
      ? '<button type="button" class="credential-action" data-credential-details>Verify credential <span aria-hidden="true">↗</span></button>'
      : '<a class="credential-action" href="' + escapeHtml(item.credentialUrl) + '" target="_blank" rel="noopener noreferrer">Verify credential <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>';

    return template('cards/certification', {
      ...localizedObject(item, t),
      credentialProvider,
      credentialId: escapeHtml(credentialId),
      credentialUrl: escapeHtml(item.credentialUrl),
      credentialArt,
      credentialAction
    });
  }).join('\n');

  const printExpertise = site.expertise.map(item => template('print/skill-group', {
    title: escapeHtml(t(item.title)),
    tools: item.tools.map(tool => escapeHtml(t(tool))).join(', ')
  })).join('\n');

  const printExperience = site.experience.map(item => template('print/experience', {
    company: escapeHtml(t(item.company)),
    role: escapeHtml(t(item.role)),
    date: escapeHtml(t(item.date)),
    points: item.points.map(point => '<li>' + escapeHtml(t(point)) + '</li>').join('')
  })).join('\n');

  const printEducation = site.education.map(item => template('print/education', localizedObject(item, t))).join('\n');
  const printCertifications = site.certifications.map(item => template('print/certification', localizedObject(item, t))).join('\n');
  const printLanguages = site.languages.map(item => template('print/language', {
    name: escapeHtml(t(item.name)),
    level: escapeHtml(t(item.level))
  })).join('\n');

  const projectCards = site.projects.map(item => {
    const category = item.category || 'web';
    if (!['web', 'android', 'windows'].includes(category)) throw new Error('Invalid project category: ' + item.name);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug || '')) throw new Error('Invalid project slug: ' + item.name);
    const shot = screenshotsFor(item)[0];
    const screenshot = shot
      ? '<span class="project-card-cover"><img src="' + escapeHtml(shot.image) + '" alt="" loading="lazy" decoding="async"></span>'
      : '<span class="project-card-cover project-preview-pending" role="img" aria-label="' + escapeHtml(t('Screenshot capture pending')) + '"><span>' + escapeHtml(t('Screenshot capture pending')) + '</span></span>';
    const cardTriggerOpen = shot
      ? '<a class="project-card-link project-lightbox-link" href="' + escapeHtml(shot.image) + '" data-gallery="' + escapeHtml(item.slug) + '" data-type="image" data-title="' + escapeHtml(t(item.name)) + '" data-description="' + escapeHtml(t(shot.caption || item.name)) + '" data-alt="' + escapeHtml(t(shot.alt || item.name)) + '" aria-label="' + escapeHtml(t('Open project gallery') + ': ' + t(item.name)) + '" aria-expanded="false" aria-controls="expanded-gallery-' + escapeHtml(item.slug) + '">'
      : '<div class="project-card-link">';
    return template('cards/project', {
      category,
      slug: escapeHtml(item.slug),
      cardTriggerOpen,
      cardTriggerClose: shot ? '</a>' : '</div>',
      screenshot,
      liveLink: item.url
        ? '<a class="project-card-live-link" href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(t(item.urlLabel || 'Live website')) + '<span aria-hidden="true"> ↗</span></a>'
        : '',
      openProjectLabel: escapeHtml(t('Open project gallery')),
      name: escapeHtml(t(item.name)),
      description: escapeHtml(t(item.description)),
      technologies: escapeHtml(item.technologies)
    });
  }).join('\n');

  const projectGalleries = site.projects.map(item => {
    const projectShots = screenshotsFor(item);
    const galleryItems = projectShots.slice(1).map(shot =>
      '<a class="project-lightbox-link" href="' + escapeHtml(shot.image) + '" data-gallery="' + escapeHtml(item.slug) + '" data-type="image" data-title="' + escapeHtml(t(item.name)) + '" data-description="' + escapeHtml(t(shot.caption || item.name)) + '" data-alt="' + escapeHtml(t(shot.alt || item.name)) + '"></a>'
    ).join('\n');
    return template('shared/project-gallery-source', {
      slug: escapeHtml(item.slug),
      galleryItems
    });
  }).join('\n');

  const printProjects = site.projects.map(item => template('print/project', {
    name: escapeHtml(t(item.name)),
    description: escapeHtml(t(item.description)),
    technologies: escapeHtml(item.technologies)
  })).join('\n');

  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': pageUrl + '#profile',
    url: pageUrl,
    name: pageTitle,
    inLanguage: language,
    mainEntity: {
      '@type': 'Person',
      '@id': siteUrl.origin + '/#person',
      name: site.name,
      url: siteUrl.origin + '/',
      sameAs: [site.linkedin],
      jobTitle: t(site.experience.find(item => item.current)?.role || site.title.split(' | ')[0]),
      description: t(site.intro),
      worksFor: {
        '@type': 'Organization',
        name: site.experience.find(item => item.current)?.company || ''
      },
      knowsAbout: [...new Set(site.expertise.flatMap(item => [t(item.title), ...item.tools.map(t)]))]
    }
  }).replace(/</g, '\\u003c');

  const engineeringItems = site.engineering.map(item =>
    '<div class="engineering-stat"><dt>' + escapeHtml(t(item.label)) + '</dt><dd>' + escapeHtml(t(item.value)) + '</dd></div>'
  ).join('');

  const heroSummary = [site.intro, site.about.at(-1)];
  const heroDetails = site.about.slice(1, -1);
  const heroFocus = ['Data Engineering', 'SQL Development', 'Business Intelligence (BI)', 'AI Automation'];

  const values = {
    ...base,
    heroRoleContent: '<strong>' + escapeHtml(t(site.experience.find(item => item.current)?.role || site.title.split(' | ')[0])) + '</strong><br>' + site.title.split(' | ').slice(1).map(value => escapeHtml(t(value))).join(' <span class="role-divider">/</span> '),
    heroSummaryContent: paragraphs(heroSummary, t),
    aboutDetailContent: paragraphs(heroDetails, t),
    heroDataProfile: paragraphs([site.about[0], site.about[1], site.about[4]], t),
    heroAiProfile: paragraphs([site.about[2], site.about[3], site.about[5]], t),
    heroFocus: tags(heroFocus, t),
    location: escapeHtml(site.location),
    mapsUrl: escapeHtml('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(site.location)),
    mapsEmbedUrl: escapeHtml('https://www.google.com/maps?q=' + encodeURIComponent(site.location) + '&z=12&output=embed'),
    experienceCards,
    careerLinks,
    educationCards,
    certificationCards,
    engineeringItems,
    printCv: template('print/cv', {
      portraitUrl: escapeHtml(site.cvPortrait),
      name: escapeHtml(site.name),
      headline: escapeHtml(site.title.split(' | ').map(t).join(' | ')),
      linkedin: escapeHtml(site.linkedin.replace(/^https:\/\/(www\.)?/, '')),
      linkedinUrl: escapeHtml(site.linkedin),
      summary: paragraphs([site.intro], t),
      printExpertise,
      printExperience,
      projectsIntro: escapeHtml(t(site.projectsIntro)),
      printProjects,
      printEducation,
      printCertifications,
      printLanguages
    }),
    projectCards,
    projectGalleries,
    projectsIntro: escapeHtml(t(site.projectsIntro)),
    projectGalleryLabel: escapeHtml(t('View project gallery')),
    experienceCount: String(site.experience.length),
    expertiseCount: String(new Set(site.expertise.flatMap(item => item.tools)).size),
    certificationCount: String(site.certifications.length)
  };

  const sections = Object.fromEntries(
    ['hero', 'profile', 'experience', 'projects', 'education'].map(name => [
      name,
      template('sections/' + name, values)
    ])
  );

  let html = template('layout', {
    ...values,
    ...sections,
    structuredData,
    header: template('shared/header', values),
    footer: template('shared/footer', values)
  });

  if (spanish) html = localizeHtml(html, translations);
  return html;
}
