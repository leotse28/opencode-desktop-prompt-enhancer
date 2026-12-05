# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

Plugin GUI pour OpenCode **Desktop** (canal expérimental) et garde d'exécution côté serveur. Il réécrit le brouillon du composer de la session avec le **modèle courant** pour en faire un prompt plus clair et exécutable, en deux styles — une instruction en quatre sections ou une version guidée en cinq — et empêche les agents de redécider sans cesse la langue de raisonnement.

## Ce que fait le plugin

- **Enhance** — la commande `/enhance` ou la pastille **Enhance** au-dessus du composer. Lit le brouillon courant en texte brut (les mentions `@text` sont lues, les pièces jointes non), le réécrit avec le modèle courant du composer et écrit le résultat **directement dans le composer**. Aucun aperçu ni boîte de confirmation.
- **Enhance 2 (guidé)** — la commande `/enhance2` ou la pastille **Enhance 2**. La réécriture utilise cinq sections — `## Goal`, `## Context`, `## Done Looks Like`, `## Avoid`, `## Check Your Work` — et se termine par une ligne demandant à l'agent cible jusqu'à cinq questions de clarification avant de commencer.
- **Sortie en sections fixes** — le style classique utilise toujours `## Goal`, `## Context`, `## Constraints` et `## Output Requirements`, dans cet ordre, pour que les agents en aval puissent l'analyser.
- **Undo** — l'action du toast, la pastille **Undo** ou `/enhance-undo` restaurent le brouillon d'avant la dernière amélioration. La plus récente est conservée par session ; elle est effacée au rechargement du plugin.
- **Liaison à la session et livraison entre sessions** — une exécution appartient à la session où elle a commencé. Si vous changez de session pendant que le modèle travaille, le résultat est mis en attente en mémoire pour cette session et réécrit automatiquement dans le composer à votre retour. Il n'atterrit jamais dans le brouillon d'une autre session ; Undo est aussi conservé par session.
- **État d'exécution par session** — seule la session en cours d'amélioration voit ses commandes et pastilles désactivées ; les autres restent utilisables.
- **Contrôle de la langue** — la langue de sortie suit le brouillon par défaut ; `/enhance-lang auto|zh|en` la choisit et le choix est conservé.
- **Préparation du modèle** — attend brièvement le catalogue de modèles du composer au premier usage et réessaie quelques fois une réponse « Model not found » pendant que le catalogue du serveur se stabilise.
- **Garde de langue de raisonnement côté serveur** — ajoute une instruction de niveau system à chaque requête de la boucle de l'agent (agents principaux, sous-agents et continuations d'outils). Les parties system existantes sont conservées et l'ajout est idempotent.
- **Raisons d'échec concrètes** — en cas d'échec, le toast affiche la cause sous-jacente (par exemple `UnexpectedStatus: 502`) ; les échecs de connexion et de passerelle sont expliqués en langage clair, l'erreur brute restant en détail.
- **N'envoie jamais** — le prompt reste dans le composer pour que vous le relisiez et l'envoyiez.

## Prérequis

- OpenCode Desktop **2.2.6** — l'exécution de bureau fournit `@opencode/plugin/gui` ; les types ont été vérifiés avec 2.2.6.
- La garde serveur utilise `@opencode/plugin` **2.3.0**.
- `dist/server.js` et `dist/gui-experimental.cjs` ont tous deux été testés (smoke test) en chargement sous Desktop CLI **2.4.3**.
- Le canal des plugins GUI est encore marqué **experimental** dans la série 2.2 et peut évoluer entre versions mineures ; compilez et montez selon votre version locale.

## Installation

### Option 1 — installer depuis GitHub (recommandé ; inclut le paquet précompilé)

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

Ou l'ajouter au fichier **global** `~/.config/opencode/opencode.json` (Desktop ne lit que ce fichier) :

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> Certaines anciennes versions d'OpenCode V2 gèrent mal la spécification `github:` ; si l'installation échoue, utilisez l'option 2.

### Option 2 — compiler depuis les sources

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # dépendances de compilation
npm run typecheck # vérification des types
npm run build     # génère dist/server.js et dist/gui-experimental.cjs
# après modification des sources : npm run dev (vite build --watch)
```

Ajoutez ensuite le **chemin absolu** du clone au tableau `plugins` du fichier global `~/.config/opencode/opencode.json` :

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

Les chemins relatifs sont résolus par rapport au dossier du fichier de configuration ; les chemins absolus sont utilisés tels quels. Si la commande n'apparaît pas, redémarrez Desktop ou vérifiez l'état de chargement, les interrupteurs et Reload dans Settings > Extensions > Plugins.

## Utilisation

| Déclencheur | Effet |
|---|---|
| `/enhance` | Réécrit le brouillon courant (quatre sections) |
| Pastille **Enhance** | Identique à `/enhance` ; le libellé devient « Enhancing… » pendant l'exécution |
| `/enhance2` | Réécrit le brouillon courant avec le style guidé en cinq sections |
| Pastille **Enhance 2** | Identique à `/enhance2` ; le libellé devient « Enhancing… » pendant l'exécution |
| `/enhance-undo` | Restaure le brouillon d'avant la dernière amélioration |
| Pastille **Undo** | Identique à `/enhance-undo` |
| `/enhance-lang auto\|zh\|en` | Choisit la langue du prompt réécrit et la conserve |
| Action « Undo » du toast | Restaure après un remplacement réussi |

Un brouillon vide affiche un conseil plutôt qu'une erreur. Si aucun modèle ne peut être déterminé, ou si le modèle ne renvoie aucun texte exploitable, le brouillon reste intact et un toast en explique la raison.

## Limites de comportement (compromis de conception)

- **Remplace le brouillon sur place, n'envoie jamais.** La décision vous revient ; depuis v0.3.1 le remplacement est entièrement automatique et Undo sert de filet de sécurité.
- Ne lit et n'écrit que le composer de la **session actuellement routée**. Home, la page des brouillons et les sessions de sous-agents n'ont pas de composer ; cela est signalé honnêtement, sans deviner.
- **La livraison entre sessions vit en mémoire.** Un résultat mis en attente survit au changement de session, mais pas à un rechargement du plugin ni à un redémarrage de l'application.
- L'amélioration appelle le point de terminaison de génération sans état intégré à Desktop (`experimental.generate.text`, arguments `{prompt, model}`) avec le modèle de `composer.model()`. Ce point de terminaison est **experimental** et facturé sur votre modèle et votre quota configurés.
- Le brouillon et le texte généré ne vivent qu'en mémoire et ne sont jamais persistés. Le seul réglage persistant est le choix de la langue.
- Non implémenté : historique d'Undo multi-étapes (le plus récent seulement), interface de réglages, amélioration automatique au changement de session (l'hôte n'expose pas d'abonnement aux événements de changement ; aujourd'hui la fonction est « livrer entre sessions », pas « déclencher au changement »).

## Historique des versions

| Version | Points clés |
|---|---|
| v0.5.0 | Style guidé Enhance 2 ; `/enhance-lang` ; attente du catalogue de modèles et nouvelle tentative sur « Model not found » ; Undo conservé par session ; échecs de connexion et de passerelle expliqués en langage clair ; confirmation d'écriture |
| v0.4.0 | Garde de langue côté serveur : un hook `context` ajoute une instruction system de résolution de langue pour les agents principaux, les sous-agents et les continuations d'outils |
| v0.3.1 | Remplacement entièrement automatique : suppression de la boîte d'aperçu, le résultat est écrit directement dans le composer |
| v0.3.0 | Livraison entre sessions : en cas de changement de session pendant l'amélioration, le résultat est mis en attente et réécrit au retour |
| v0.2.1 | Suppression de l'instruction supplémentaire ; le toast d'échec affiche la raison concrète ; la liaison à la session évite les livraisons erronées ; sortie structurée en quatre sections |
| v0.2.0 | Undo, instructions supplémentaires, contrôle de la langue, conseil pour brouillon vide |
| v0.1.0 | Première version : commande `/enhance` et bouton Enhance, remplacement direct |

## Journal de conception (ADR-lite)

- Contexte et options : un plugin serveur exposant le point de terminaison d'amélioration via RPC, ou la GUI appelant directement le point de terminaison de génération sans état ; la prévention de la boucle de langue pouvait vivre uniquement dans des instructions en prose ou dans un hook d'exécution.
- Choix : la GUI gère l'amélioration du prompt ; un hook `context` côté serveur ajoute la garde de résolution de langue sans remplacer les prompts des agents.
- Conséquences : la GUI appelle toujours directement `experimental.generate.text` ; le hook serveur conserve les parties system existantes et est idempotent ; modifier les sources impose une recompilation ; l'API GUI est expérimentale et couplée à la version.

## Désinstallation

Supprimez l'entrée du tableau `plugins` dans `opencode.json` et supprimez le dossier.

## État (mode honnête)

- Le 2026-12-05, les trois scripts de test principaux passent sur le `dist/` compilé : `test-build-prompt.cjs` (32 assertions), `test-language-guard.cjs` (7 assertions) et `test-undo-action.cjs` (4 assertions) — 43 assertions, 0 échec.
- L'arbre actuel isole l'état d'exécution par session, conserve Undo par session et sépare les décisions pures dans `undoAction`, `networkCause`, `statusOf`, `gatewayCause` et `responseText` ; toutes sont couvertes par les assertions ci-dessus.
- Les journaux de Desktop CLI 2.4.3 montrent le chargement de `dist/server.js` et de `dist/gui-experimental.cjs`. Aucune capture au niveau de la requête réelle de la garde injectée n'a été réalisée.
- Le rendu réel dans Desktop, les toasts, les appels au modèle et la livraison entre sessions ne sont **pas testés par machine** — il n'existe pas d'automatisation GUI ; une acceptation manuelle est nécessaire.
- L'espace de test `PromptEnhacerProject/` figure dans `.gitignore` ; un clone neuf ne contient donc pas les scripts de test et `npm test` ne peut pas s'exécuter avant leur ajout.
- La garde est défensive : elle ne modifie pas le plugin local distinct `think-language-temperature` qui émet le marqueur d'exécution.
- Avant de charger un plugin local, vérifiez que votre version de Desktop ne rejette pas les plugins GUI tiers (Settings > Extensions > Plugins).