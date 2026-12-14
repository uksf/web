const fs = require('fs');
const path = require('path');

const themePath = path.join(__dirname, '..', 'node_modules', 'primeng', 'resources', 'themes', 'md-dark-indigo', 'theme.css');

if (!fs.existsSync(themePath)) {
    process.exit(0);
}

let css = fs.readFileSync(themePath, 'utf8');
const original = css;

css = css.replace(/\/\*\s*roboto-[\s\S]*?\*\/\s*@font-face\s*\{[^}]*\}/g, '');

if (css !== original) {
    fs.writeFileSync(themePath, css, 'utf8');
}
