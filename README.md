# Ninja Project

Prototype de jeu d’action et de plateforme 2D avec défilement horizontal, destiné à fonctionner sur PC dans un navigateur moderne.

Le projet utilise du code, des personnages, des décors, un niveau et des sons originaux. Il reprend uniquement des mécaniques génériques du genre : déplacement, saut, combats rapprochés, projectiles et ennemis. Aucun asset de Sega ou de *Shinobi* n’est inclus.

## Fonctionnalités du prototype

- Affichage HD 1280 × 720 avec HTML5 Canvas et mise à l’échelle responsive.
- Niveau original « Vallée des Lanternes » avec plateformes, ravins et caméra de suivi.
- Héros issu d’un portrait original, avec idle procédural du buste et du foulard à pieds fixes.
- Course vectorielle articulée avec alternance des jambes et des bras, activée uniquement pendant une course au sol maintenue ; le portrait reste utilisé pour les petits mouvements et les sauts.
- Attaques au sabre avec huit sprites nettoyés et alignés, sélectionnés selon la hauteur et synchronisés avec la phase active des coups.
- Ennemis et décors dessinés vectoriellement par code.
- Frappes hautes, moyennes et basses, shurikens, ennemis au corps à corps et à distance.
- Vie, invulnérabilité temporaire, score, chronomètre, particules et effets sonores synthétisés.
- Écrans titre, pause, défaite et victoire.
- Version autonome `ninja-project.html` jouable par double-clic, sans Node.js ni serveur.

## Ressources artistiques

Le portrait de référence, le sprite du héros et la planche de sabre sont des visuels originaux fournis par l’auteur du projet. `hero-idle.png` est une version recadrée et réduite d’une frame neutre dérivée du portrait validé. Les huit frames de `assets/sword/` sont découpées, nettoyées et alignées à partir de la planche de sabre validée.

## Jouer sans installer Node.js

Le fichier `ninja-project.html` contient déjà le code, les styles et les images du héros et du sabre. Il fonctionne hors ligne dans un navigateur récent.

1. Ouvre `ninja-project.html` sur GitHub.
2. Clique sur l’icône **Download** dans la barre du fichier. Si elle n’apparaît pas, ouvre **Raw** puis enregistre la page avec `Ctrl+S` ou `Cmd+S`.
3. Double-clique sur le fichier téléchargé pour l’ouvrir dans ton navigateur.

Aucune installation, aucune commande et aucune connexion Internet ne sont nécessaires après le téléchargement. Un clavier est requis pour jouer.

## Lancer avec Node.js (développement)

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
npm run build:standalone
```

`npm run build:standalone` régénère `ninja-project.html` après une modification des sources. `npm run check` vérifie également que ce fichier est à jour.

Les tests automatisés couvrent le démarrage, les déplacements, la caméra, les sauts, les frappes, les shurikens, les dégâts, l’invulnérabilité, la pause, la victoire, les chutes, l’indépendance des données de niveau, le format du sprite, la déformation procédurale de l’idle, l’alternance de la course, la transition entre les deux rendus, la conservation du portrait pour les petits mouvements et les sauts, la sélection des frames de sabre, la phase active des coups et le démarrage de la version autonome sans serveur.

## Structure

- `ninja-project.html` : version autonome à télécharger et à ouvrir directement.
- `scripts/build-standalone.js` : générateur de la version autonome, sans dépendance.
- `src/game.js` : simulation, physique, combats et état de la partie.
- `src/levels.js` : données du niveau original.
- `src/renderer.js` : rendu Canvas, sprite du héros, idle et course procéduraux, transition, décors, HUD et particules.
- `assets/hero-idle.png` : sprite transparent recadré du héros.
- `assets/hero-reference.jpg` : portrait validé conservé comme référence artistique.
- `assets/sword/` : huit sprites de sabre nettoyés et leurs métadonnées d’ancrage.
- `src/input.js` : commandes clavier.
- `src/audio.js` : effets sonores Web Audio synthétisés.
- `src/main.js` : boucle à pas de temps fixe et initialisation.
- `src/server.js` : petit serveur statique local, sans dépendance.
- `test/game.test.js` : tests du moteur avec le runner intégré à Node.js.
- `test/renderer.test.js` : tests du rendu et de l’animation procédurale.
- `test/standalone.test.js` : tests de la version autonome hors ligne.

## Limites actuelles

Ce prototype contient un seul niveau et ne propose ni sauvegarde, ni manette, ni version mobile tactile. L’idle utilise le portrait, les attaques utilisent les sprites de sabre, tandis que la course utilise temporairement un rendu vectoriel moins fidèle au portrait afin de garantir une alternance lisible des membres. Des sprites dédiés seront nécessaires pour unifier durablement la course et les autres actions. Ces éléments pourront faire l’objet d’itérations ultérieures.
