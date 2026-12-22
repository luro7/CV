import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Keep existing widget and print rules below the screen design in the cascade.
const foundation = [
  'main', 'interactive', 'engineering', 'project-gallery', 'theme',
  'capability-map', 'experience-timeline', 'project-showcase', 'credential-wall'
]
const screen = ['base', 'navigation', 'home', 'experience', 'expertise', 'projects', 'education']

export function buildStyles(root, output) {
  function combine(folder, names) {
    return names.map(name => {
      const css = readFileSync(resolve(root, folder, name + '.css'), 'utf8')
      return '/* ' + name + ' */\n' + css.replace(/^@charset [^;]+;/, '')
    }).join('\n')
  }
  writeFileSync(resolve(output, 'css/site.css'), [
    '@layer foundation {', combine('public/css', foundation), '}',
    '@media screen {', combine('src/styles', screen), '}'
  ].join('\n'))
}
