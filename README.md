# Ninja Project

Prototype de jeu d’action et de plateforme 2D avec défilement horizontal, destiné à fonctionner sur PC dans un navigateur moderne.

Le projet utilise du code, des personnages, des décors, un niveau et des sons originaux. Il reprend uniquement des mécaniques génériques du genre : déplacement, saut, combats rapprochés, projectiles et ennemis. Aucun asset de Sega ou de *Shinobi* n’est inclus.

## Fonctionnalités du prototype

- Affichage HD 1280 × 720 avec HTML5 Canvas et mise à l’échelle responsive.
- Niveau original « Vallée des Lanternes » avec plateformes, ravins et caméra de suivi.
- Personnage et ennemis dessinés vectoriellement par code, sans images externes.
- Frappes hautes, moyennes et basses, shurikens, ennemis au corps à corps et à distance.
- Vie, invulnérabilité temporaire, score, chronomètre, particules et effets sonores synthétisés.
- Écrans titre, pause, défaite et victoire.

## Lancer le jeu

Prérequis : Node.js 22 ou une version récente équivalente. Aucune dépendance npm n’est nécessaire.

```bash
npm run dev
```

Ouvrir **[http://127.0.0.1:4173](http://127.0.0.1:4173)** dans un navigateur. Le serveur local écoute uniquement sur `127.0.0.1`.

## Commandes

| Action | Touches |
| --- | --- |
| Commencer / recommencer | Entrée, Espace ou clic |
| Se déplacer | A/D, Q/D ou flèches gauche/droite |
| Sauter | Espace ou flèche haut |
| Frappe moyenne | J |
| Frappe haute | W ou Z, puis J |
| Frappe basse | S ou flèche bas, puis J |
| Lancer un shuriken | K |
| Pause | P ou Échap |
| Couper / activer le son | M |

L’objectif est d’atteindre le portail situé à l’extrémité droite de la vallée. Vaincre les ennemis rapporte des points, mais n’est pas obligatoire pour terminer le niveau.

## Vérifications

```bash
npm test
npm run check
```

Les tests automatisés couvrent le démarrage, les déplacements, la caméra, les sauts, les frappes, les shurikens, les dégâts, l’invulnérabilité, la pause, la victoire, les chutes et l’indépendance des données de niveau.

## Structure

- `src/game.js` : simulation, physique, combats et état de la partie.
- `src/levels.js` : données du niveau original.
- `src/renderer.js` : rendu Canvas, sprites vectoriels, décors, HUD et particules.
- `src/input.js` : commandes clavier.
- `src/audio.js` : effets sonores Web Audio synthétisés.
- `src/main.js` : boucle à pas de temps fixe et initialisation.
- `src/server.js` : petit serveur statique local, sans dépendance.
- `test/game.test.js` : tests du moteur avec le runner intégré à Node.js.

## Limites actuelles

Ce prototype contient un seul niveau et ne propose ni sauvegarde, ni manette, ni version mobile tactile. Ces éléments pourront faire l’objet d’itérations ultérieures.
