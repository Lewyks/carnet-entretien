# Carnet d'entretien

Web app (PWA) de suivi des entretiens de véhicules, pensée pour iPhone.

- 100 % hors ligne une fois installée (service worker)
- Données stockées **uniquement sur le téléphone** (IndexedDB) : rien n'est envoyé sur internet
- HTML, CSS et JavaScript natifs, sans compilation ni dépendance

## Installer sur iPhone

1. Ouvrir l'adresse de l'app dans **Safari** (pas Chrome).
2. Toucher le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisir **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. Ouvrir l'app depuis la nouvelle icône « Entretiens ». Elle fonctionne ensuite sans réseau.

> Les données sont liées à l'app installée. Supprimer l'icône de l'écran d'accueil efface les données.

## Sauvegarde des données

Les données ne sont pas visibles dans l'app Fichiers : elles sont dans la mémoire interne de l'app.
Pour en garder une copie : roue dentée ⚙️ > **Exporter une sauvegarde**, puis « Enregistrer dans Fichiers »
(iCloud Drive conseillé). Pour les remettre (nouvel iPhone…) : ⚙️ > **Importer une sauvegarde**.

## Structure du code

```
index.html              Page unique
manifest.webmanifest    Nom, icônes, mode plein écran
sw.js                   Service worker (cache hors ligne)
css/styles.css          Styles
icons/                  Icônes de l'app
js/app.js               Point d'entrée : déclaration des pages
js/router.js            Navigation (#/...)
js/ui.js                Utilitaires d'affichage (format €, dates, confirmation…)
js/data/db.js           Accès IndexedDB + migrations de schéma
js/data/vehicles.js     Véhicules
js/data/maintenances.js Entretiens
js/views/*.js           Une page = un fichier
```

### Ajouter une fonctionnalité

- **Nouvelle page** : créer `js/views/maPage.js`, la déclarer dans `js/app.js`.
- **Nouvelles données** : incrémenter `DB_VERSION` dans `js/data/db.js` et ajouter
  un bloc `if (oldVersion < N)` dans `upgrade()` (les données existantes sont conservées).
- **Publier une mise à jour** : ajouter les nouveaux fichiers à `ASSETS` et
  **incrémenter `VERSION`** dans `sw.js`, sinon les téléphones gardent l'ancienne version.
  L'app se met à jour au deuxième lancement suivant la publication (réseau nécessaire).

## Tester en local

```bash
python3 -m http.server 8765
```

puis ouvrir http://localhost:8765.

## Pistes pour la suite

- Photos / PDF des factures (stockage en `Blob` dans un nouveau magasin IndexedDB)
- Synchronisation en ligne privée
