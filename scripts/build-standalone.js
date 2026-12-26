import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const moduleNames = ['levels.js', 'game.js', 'audio.js', 'input.js', 'renderer.js', 'main.js'];
const swordPaths = Array.from({ length: 8 }, (_, index) => `assets/sword/attack-${index + 1}.png`);
const outputPath = resolve(root, 'ninja-project.html');
const [template, css, image, swordImages, sources] = await Promise.all([
  readFile(resolve(root, 'index.html'), 'utf8'),
  readFile(resolve(root, 'styles.css'), 'utf8'),
  readFile(resolve(root, 'assets/hero-idle.png')),
  Promise.all(swordPaths.map((path) => readFile(resolve(root, path)))),
  Promise.all(moduleNames.map((name) => readFile(resolve(root, 'src', name), 'utf8')))
]);

const imageUri = `data:image/png;base64,${image.toString('base64')}`;
const swordUris = swordImages.map((swordImage) => `data:image/png;base64,${swordImage.toString('base64')}`);
const bundle = sources.map((source, index) => {
  let code = source.replace(/^import .*;\r?\n/gm, '');
  code = code.replace(/^export\s+(?=(?:const|function|class)\b)/gm, '');
  if (moduleNames[index] === 'main.js') {
    code = code.replace("'./assets/hero-idle.png'", `'${imageUri}'`);
    swordPaths.forEach((path, swordIndex) => {
      code = code.replace(`'./${path}'`, `'${swordUris[swordIndex]}'`);
    });
    if (code.includes("'./assets/")) {
      throw new Error('Un asset du point d’entrée n’a pas été intégré');
    }
  }
  if (/^import\s/m.test(code) || /^export\s/m.test(code)) {
    throw new Error(`Module non convergé dans ${moduleNames[index]}`);
  }
  return code;
}).join('\n');

const script = `async function startNinjaProject() {\n'use strict';\n${bundle}\n}\n\nstartNinjaProject().catch((error) => {\n  const help = document.querySelector('.help');\n  if (help) help.textContent = 'Impossible de démarrer le jeu. Utilise un navigateur récent et recharge la page.';\n  console.error(error);\n});`;
const safeScript = script.replace(/<\/script/gi, '<\\/script');
const stylesheetLink = '<link rel="stylesheet" href="./styles.css">';
const moduleScript = '<script type="module" src="./src/main.js"></script>';

if (!template.includes(stylesheetLink) || !template.includes(moduleScript)) {
  throw new Error('Le gabarit HTML ne contient pas les balises attendues');
}

const html = template
  .replace(stylesheetLink, `<style>\n${css}\n</style>`)
  .replace(moduleScript, `<script>\n${safeScript}\n</script>`);

if (process.argv.includes('--check')) {
  const current = await readFile(outputPath, 'utf8').catch(() => null);
  if (current !== html) {
    console.error('ninja-project.html n’est pas à jour. Exécute npm run build:standalone.');
    process.exitCode = 1;
  } else {
    console.log('ninja-project.html est à jour.');
  }
} else {
  await writeFile(outputPath, html);
  console.log(`ninja-project.html généré (${Buffer.byteLength(html)} octets).`);
}
