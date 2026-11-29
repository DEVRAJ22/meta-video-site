const fs = require('fs');

fs.rmSync('public', { recursive: true, force: true });
fs.mkdirSync('public', { recursive: true });

for (const name of ['index.html', 'styles.css', 'app.js', 'supabase-config.js']) {
  fs.copyFileSync(name, `public/${name}`);
}

fs.cpSync('supabase', 'public/supabase', { recursive: true });
