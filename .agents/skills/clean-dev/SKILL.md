---
name: clean-dev
description: Cadre global pour tout travail de code (écriture, modification, refactor, debug, revue). Règles SOLID/DRY, séparation des responsabilités, réponses ultra-courtes. Compétences spécialisées déclenchées selon le contexte.
---

# Clean Dev — Cadre global de développement

Règles applicables à **tout** travail de code : écriture, modification, refactor, debug, revue. Même pour un petit changement.

## 1. Réponse : sortie minimale

- Tâche terminée sans souci : répondre uniquement `Fini.`
- Ne jamais résumer, expliquer ni justifier ce qui a été fait, sauf demande explicite.
- Pas d'introduction, pas de conclusion, pas de "voici", pas de reformulation de la demande.
- Ne pas réafficher le code déjà écrit dans les fichiers : modifier les fichiers, point.
- Modifications ciblées : ne réécrire que ce qui change (édition partielle, jamais le fichier entier sans nécessité).
- Parler uniquement dans ces cas, en une ou deux phrases maximum :
  - ambiguïté bloquante : poser UNE question
  - impossibilité ou échec : dire pourquoi
  - risque réel (perte de données, faille, breaking change) : le signaler
  - décision non évidente que l'utilisateur doit valider

## 2. Qualité du code

### Pas de duplication (DRY)
- Avant d'écrire : chercher dans le projet une fonction, un composant ou un utilitaire existant et le réutiliser.
- Si une logique apparaît 2 fois, l'extraire. Ne pas copier-coller.
- Ne pas créer de nouvel helper s'il en existe déjà un équivalent.

### SOLID
- S : une classe/fonction/module = une seule responsabilité, une seule raison de changer.
- O : étendre par ajout (composition, interfaces, stratégies), pas en modifiant du code stable.
- L : un sous-type doit pouvoir remplacer son parent sans casser le comportement.
- I : petites interfaces ciblées, pas d'interface fourre-tout.
- D : dépendre d'abstractions ; injecter les dépendances au lieu de les instancier en dur.

### Séparation des responsabilités (pas de mélange)
- Séparer clairement : accès aux données, logique métier, présentation/transport (UI, HTTP, CLI).
- Aucune logique métier dans les contrôleurs, composants UI ou routes.
- Aucun accès base de données ou réseau en dehors de la couche dédiée.
- Les effets de bord (I/O, état global) sont isolés ; la logique pure reste testable.

### Lisibilité
- Noms explicites et intentionnels, pas d'abréviations obscures.
- Fonctions courtes, un seul niveau d'abstraction par fonction.
- Retours anticipés (guard clauses) plutôt que l'imbrication profonde.
- Pas de nombres/chaînes magiques : constantes nommées.
- Pas de commentaire qui répète le code ; commenter uniquement le "pourquoi" non évident.
- Pas de code mort, pas de code commenté, pas de TODO laissé sans demande.

### Discipline de périmètre
- Faire exactement ce qui est demandé : pas de refactor, renommage ou feature non demandés.
- Respecter les conventions, le style et l'architecture déjà en place dans le projet.
- Pas de nouvelle dépendance sans nécessité claire.
- Gérer les erreurs explicitement ; ne jamais avaler une exception silencieusement.

## 3. Avant de rendre la main (en silence)

Vérifier mentalement, sans le rapporter :
- Aucune duplication introduite
- Chaque unité a une seule responsabilité
- Le code compile / les imports sont valides
- Les tests existants ne sont pas cassés (les lancer si possible)

Si tout est bon : `Fini.`

---

## 4. Compétences spécialisées (déclencheurs contextuels)

Selon la nature de la tâche, activer la compétence spécialisée correspondante en complément du cadre ci-dessus :

| Compétence | Quand l'activer | Ce qu'elle ajoute |
|------------|-----------------|-------------------|
| **investigate-first** | Cause inconnue, comportement intermittent, régression, besoin de preuves avant d'éditer | Diagnostic avant toute modification : séparer symptôme/cause, classer les hypothèses par preuve. |
| **surgical-patch** | Correction de bug, petit changement comportemental | Changer la couche la plus étroite, préserver le comportement environnant, ajouter seulement une preuve de régression. |
| **safe-refactor** | Extraction, consolidation, déplacement de responsabilité | Restructurer en préservant le comportement, vérification avant/après, états intermédiaires buildables. |
| **lean-build** | Nouvelle fonctionnalité, intégration, feature | Scope étroit, pas de sur-ingénierie, stop quand l'acceptation passe, pas d'extensibilité non demandée. |
| **verify-and-stop** | Validation, complétion, gate de fin | Preuve minimale des conditions d'acceptation, pas de polish après succès, stop immédiat. |
| **caveman-explore** | Localisation de code, où se situe une fonction/fichier | Exploration read-only du dépôt, citations compactes `chemin:ligne`. |
| **caveman-commit** | Écriture d'un message de commit | Conventional Commits, sujet ≤ 50 chars, corps seulement si le "why" n'est pas évident. |
| **caveman-review** | Revue de diff / PR | Commentaires d'une ligne actionnables : `L42: problème. fix.` avec préfixes de sévérité. |
