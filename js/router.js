// Routeur minimal basé sur le fragment d'URL (#/...).
// Fonctionne sur GitHub Pages et hors ligne, sans configuration serveur.
//
// Une route = un motif et une vue :
//   addRoute('/vehicule/:id', vehicleDetail)
// La vue est une fonction async (container, params) qui dessine la page.
// Elle peut retourner une fonction de nettoyage appelée au changement de page.

const routes = [];
let cleanup = null;

export function addRoute(pattern, view) {
  const keys = [];
  const regex = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => {
    keys.push(k);
    return '([^/]+)';
  }) + '/?$');
  routes.push({ regex, keys, view });
}

export function navigate(path, { replace = false } = {}) {
  const hash = '#' + path;
  if (replace) {
    history.replaceState(null, '', hash);
    render();
  } else if (location.hash === hash) {
    render();
  } else {
    location.hash = hash;
  }
}

async function render() {
  const path = location.hash.slice(1) || '/';
  const container = document.getElementById('app');
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;

  for (const r of routes) {
    const m = path.match(r.regex);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      try {
        cleanup = await r.view(container, params);
      } catch (err) {
        console.error(err);
        container.innerHTML = '<p class="empty">Une erreur est survenue.<br><a href="#/">Retour à l\'accueil</a></p>';
      }
      window.scrollTo(0, 0);
      return;
    }
  }
  navigate('/', { replace: true });
}

export function startRouter() {
  window.addEventListener('hashchange', render);
  render();
}
