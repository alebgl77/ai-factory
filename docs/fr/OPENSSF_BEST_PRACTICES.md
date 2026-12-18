# Dossier de candidature OpenSSF Best Practices

[English](../OPENSSF_BEST_PRACTICES.md) · **Français**

Mis à jour le 2026-12-18 à partir du commit `de6e2a4` de `main`. La dernière release est la v1.2.1 (2026-11-27, commit de tag `92ef4fe`). L'édition précédente avait été préparée le 2026-11-27 à partir de `49ae650`. Le job CI `lint` et les notes de la release 1.3.0 ont été ajoutés après `de6e2a4` ; les lignes qui en dépendent le précisent. Ce dossier recense des preuves, sans attribuer de badge ni déclarer tous les critères satisfaits.

La [recherche de projets](https://www.bestpractices.dev/en/projects.json?url=https%3A%2F%2Fgithub.com%2Falebgl77%2Fai-factory) n'a trouvé aucune candidature le 2026-11-27. Le 2026-12-18, bestpractices.dev n'était pas joignable depuis l'environnement qui a préparé cette mise à jour : ni cette recherche ni les pages de critères n'ont donc été revérifiées. Les vérifier toutes deux avant de candidater.

Utiliser les [critères officiels passing](https://www.bestpractices.dev/en/criteria/0) et leurs [détails d'applicabilité](https://www.bestpractices.dev/en/criteria/0?details=true), lus pour la dernière fois le 2026-11-27. **E** indique une preuve dans le dépôt ; **O**, une vérification ou attestation du responsable ; **G**, une lacune non résolue. Ces étiquettes ne sont pas les réponses du formulaire. N/A exige que le critère l'autorise et une justification factuelle.

## Preuves vérifiées sur `de6e2a4` (2026-12-18)

| Contrôle | Résultat |
|---|---|
| [Exécution CI 50251804421](https://github.com/alebgl77/ai-factory/actions/runs/50251804421) | 12 jobs réussis : détection des changements, pytest API et garde-fous, configuration, gitleaks, licences, actionlint et zizmor, validation Compose, e2e navigateur, identité des images de release, smoke de la pile complète et e2e SSO. Le job Kubernetes a été sauté, la détection des changements n'ayant trouvé aucune modification Kubernetes. |
| [Exécution sécurité 50251804443](https://github.com/alebgl77/ai-factory/actions/runs/50251804443) | pip-audit, analyse Trivy du dépôt, analyse Trivy et SBOM des six images, SBOM des sources : tous réussis. |
| [Exécution CodeQL 50251804501](https://github.com/alebgl77/ai-factory/actions/runs/50251804501) | Analyses Actions, JavaScript/TypeScript et Python en `security-extended` réussies. |
| [Exécution fuzzing 50251804495](https://github.com/alebgl77/ai-factory/actions/runs/50251804495) | Les deux cibles Atheris ont exécuté 25 000 entrées chacune, sans plantage. |
| [Exécution Scorecard 50251804473](https://github.com/alebgl77/ai-factory/actions/runs/50251804473) | Réussie. Score global 7,6. |
| gitleaks 8.30.1 en local | Aucune fuite dans l'arbre de travail ni dans les 59 commits de l'historique. |
| pip-audit en local | Aucune vulnérabilité connue dans les 10 fichiers de dépendances verrouillés par hachage. |
| Réglages du dépôt (API GitHub) | Signalement privé de vulnérabilités, secret scanning, push protection et mises à jour de sécurité Dependabot activés. GitHub Discussions est désactivé. |
| Données du dépôt (API GitHub) | Alertes Dependabot, tous états confondus : 0. Avis de sécurité du dépôt visibles depuis cette session : 0. Issues : 0 depuis la création le 2026-11-04, pour 85 pull requests. |
| Code scanning sur `main` (vue du responsable) | Seules les quatre alertes de posture Scorecard étaient ouvertes : Maintained, Code-Review, Branch-Protection et CII-Best-Practices. Aucune alerte CodeQL ou Trivy ouverte. L'API code scanning n'est pas lisible depuis cette session. |

## Critères obligatoires : 43 identifiants

| Identifiant du critère | État des preuves | Preuve ou action restante |
|---|---|---|
| `description_good` | E | Le [README](../../README.fr.md) décrit le jumeau numérique, la démo et le périmètre des pilotes privés. |
| `interact` | E | [README](../../README.fr.md), [guide de contribution](../../CONTRIBUTING.md), [issues](https://github.com/alebgl77/ai-factory/issues). |
| `contribution` | E | [CONTRIBUTING](../../CONTRIBUTING.md) décrit les pull requests ciblées et les discussions de conception. |
| `floss_license` | E | [Licence MIT](../../LICENSE) ; périmètre des tiers dans [LICENSES](LICENSES.md). |
| `license_location` | E | [LICENSE](../../LICENSE) à la racine. |
| `documentation_basics` | E | [README](../../README.fr.md), [index documentaire](README.md), [guide de déploiement](../DEPLOYMENT.md). |
| `documentation_interface` | E | [Contrat API](../CONTRACT.md), [README API](../../api/README.fr.md), `/api/v1/docs` généré. |
| `sites_https` | E | [Dépôt](https://github.com/alebgl77/ai-factory), [démo](https://alebgl77.github.io/ai-factory/), [releases](https://github.com/alebgl77/ai-factory/releases) en HTTPS. |
| `discussion` | E | Les [issues](https://github.com/alebgl77/ai-factory/issues) publiques sont recherchables, adressables par URL et utilisables dans un navigateur. GitHub Discussions est désactivé, mais le [sélecteur d'issues](../../.github/ISSUE_TEMPLATE/config.yml) y renvoie. Activer Discussions ou retirer ce lien. |
| `maintained` | E | `main` a reçu 24 commits après `49ae650`, le dernier étant `de6e2a4` du 2026-12-18. Réévaluer au moment de la candidature. |
| `repo_public` | E | [Sources publiques](https://github.com/alebgl77/ai-factory). |
| `repo_track` | E | L'historique Git conserve auteurs, dates et différences. |
| `repo_interim` | E | L'[historique](https://github.com/alebgl77/ai-factory/commits/main/) et les pull requests conservent les changements entre releases. |
| `version_unique` | E | [CHANGELOG](../../CHANGELOG.md) et [workflow de release](../../.github/workflows/release.yml) utilisent des tags versionnés. |
| `release_notes` | E | Le [CHANGELOG](../../CHANGELOG.md) décrit les changements et prérequis de mise à jour ; le workflow de release l'utilise. |
| `release_notes_vulns` | O | Aucun avis de sécurité n'a été publié pour le code du projet. `main` corrige des vulnérabilités qu'aucune release ne livre encore : `ee533f8` (#73) nomme CVE-2026-136270 dans la libc. Les analyses planifiées du commit v1.2.1 ont aussi signalé des résultats HIGH sur les images à partir du 2026-12-03, par exemple busybox CVE-2026-140044 et OpenSSL CVE-2026-107494 (exécutions [47020554867](https://github.com/alebgl77/ai-factory/actions/runs/47020554867) et [47647339130](https://github.com/alebgl77/ai-factory/actions/runs/47647339130)). La [section 1.3.0 du CHANGELOG](../../CHANGELOG.md#130-2026-12) nomme CVE-2026-107494, CVE-2026-124709, CVE-2026-136270 et CVE-2026-140044 avec les images concernées. Elle deviendra une preuve de notes de release une fois la v1.3.0 publiée. |
| `report_process` | E | [Guide de contribution](../../CONTRIBUTING.md) et [formulaire de bug](../../.github/ISSUE_TEMPLATE/bug_report.yml). |
| `report_responses` | O | Aucune issue n'a été ouverte depuis la création du dépôt : la fenêtre de 2 à 12 mois ne contient aucun signalement. Répondre comme le formulaire le permet pour zéro signalement, en citant ce décompte. |
| `report_archive` | E | [Archive des issues](https://github.com/alebgl77/ai-factory/issues?q=is%3Aissue). |
| `vulnerability_report_process` | E | [Politique de sécurité](../../SECURITY.md#signaler-une-vulnérabilité). |
| `vulnerability_report_private` | E | La politique renvoie au [formulaire privé](https://github.com/alebgl77/ai-factory/security/advisories/new). L'API a renvoyé `enabled: true` le 2026-11-27, puis de nouveau le 2026-12-18. |
| `vulnerability_report_response` | O | L'API des avis n'a renvoyé aucun avis à cette session, qui peut ne pas voir les signalements encore en tri. Confirmer dans Security › Advisories qu'aucun signalement privé n'est arrivé, ou comparer chaque première réponse au délai de 14 jours. L'objectif annoncé est de 72 heures. |
| `build` | E | [Dockerfile API](../../api/Dockerfile), [Dockerfile dashboard](../../dashboard/Dockerfile), [Compose](../../docker-compose.yml), [CI](../../.github/workflows/ci.yml). |
| `test` | E | Suites publiques pytest et navigateur ; commandes dans [CONTRIBUTING](../../CONTRIBUTING.md) et la CI. |
| `test_policy` | E | Le guide de contribution exige explicitement des tests automatisés pour toute fonctionnalité majeure. |
| `tests_are_added` | E | `4d7b9a6` (#79) ajoute des tests API, de déploiement et navigateur avec l'isolation des espaces de travail et les changements SSO. `92ef4fe` (1.2.1) ajoute des cibles de fuzzing et des tests de régression avec la correction des adresses de pairs. |
| `warnings` | E | Le job CI `lint`, ajouté après `de6e2a4`, exécute Ruff (`E4`, `E7`, `E9`, `F`) sur les fichiers Python suivis, ShellCheck sur chaque script shell suivi, et ESLint `recommended` sur le JavaScript du dashboard et des tests navigateur, y compris les scripts des pages HTML. Tout résultat fait échouer le job ; ESLint tourne avec `--max-warnings 0`. Le code vendu, généré et `integrations/` est exclu. actionlint vérifie toujours les étapes `run:` des workflows et CodeQL ses requêtes de sécurité. Tant que le job n'a pas tourné sur `main`, la preuve est sa configuration et une exécution locale sans résultat : consigner ici sa première exécution réussie sur `main`. |
| `warnings_fixed` | E | Les premières exécutions ont signalé 6 résultats de style Ruff (E702, E731), 7 résultats ShellCheck (6 × SC2337 sur des pipelines `grep -q`, 1 × SC2034) et 2 résultats ESLint (une affectation inutile et un échappement inutile dans une expression régulière). Tous sont corrigés dans le code. Le ShellCheck embarqué dans l'image de la CI a aussi signalé une note SC2016 sur un script `bash -c` volontairement entre apostrophes : une directive sur cette ligne la désactive et en donne la raison. Les 26 signalements Ruff restants sont des imports de fixtures pytest partagées, vus comme inutilisés ou redéfinis ; `ruff.toml` ignore F401 et F811 dans ces deux fichiers de test et en donne la raison. |
| `know_secure_design` | O | Un développeur principal doit évaluer personnellement les connaissances de conception détaillées par le critère ; code et scanners ne les attestent pas. |
| `know_common_errors` | O | Un développeur principal doit attester des classes de vulnérabilités pertinentes et de leurs parades d'après ses propres connaissances. |
| `crypto_published` | O | Dans le code du projet, seuls des algorithmes publiés sont utilisés : SHA-256, HMAC-SHA-256 avec comparaison en temps constant, bcrypt pour l'[authentification basic au bord](../../compose/caddy/Caddyfile), et signatures Sigstore sans clé pour les releases. Une recherche sur `de6e2a4` n'a trouvé ni MD5, ni SHA-1, ni DES, ni RC4. Décider du périmètre des services tiers embarqués. |
| `crypto_floss` | O | `hashlib`, `hmac` et `secrets` de Python sur OpenSSL, bcrypt de Caddy, cosign et Web Crypto des navigateurs. Confirmer que chacun est FLOSS. [Inventaire des licences](../../licenses/third_party.yaml) et [contrôle](../../scripts/check_licenses.py). |
| `crypto_keylength` | O | Les clés HMAC générées font 32 octets, issues de `secrets.token_bytes(32)` ([état](../../api/app/state.py)). Les clés de signature des approbations sont limitées à 32–128 octets ([approbations](../../api/ai_factory_workbench/approvals.py)). Vérifier les secrets fournis par l'exploitant et les réglages TLS face aux minimums officiels. |
| `crypto_working` | O | Aucun algorithme cassé dans le code du projet. Examiner les valeurs par défaut des services embarqués et justifier toute exception de protocole. |
| `crypto_password_storage` | O | L'API ne stocke aucun mot de passe utilisateur : en mode `proxy`, elle fait confiance à l'identité transmise par le proxy SSO (OIDC). L'[authentification basic au bord](../../compose/caddy/Caddyfile) utilise une empreinte bcrypt. Examiner les stockages de mots de passe des services embarqués. Les identifiants d'API sortants sont un autre cas. |
| `crypto_random` | O | Les clés et nonces du projet viennent de `secrets` ou `uuid4` en Python, et les identifiants côté navigateur de `crypto.getRandomValues`. `Math.random` dans [dashboard/index.html](../../dashboard/index.html) ne sert qu'à nommer les réservations locales de la démo et à déphaser les animations, jamais à produire un secret. Confirmer le périmètre des services embarqués. |
| `delivery_mitm` | E | Sources/releases en HTTPS et [vérification des signatures](../../SECURITY.md#vérifier-une-release). |
| `delivery_unsigned` | E | Les téléchargements de build passent uniquement en HTTPS et sont vérifiés par une empreinte SHA-256 versionnée dans le dépôt ([outils Kubernetes](../../.github/scripts/install_kubernetes_tools.sh), [Syft](../../.github/scripts/install_syft.sh)). Les images de base sont épinglées par digest. Les installations Python utilisent `--require-hashes`. L'archive three.js est comparée à une empreinte SRI épinglée ([Dockerfile dashboard](../../dashboard/Dockerfile)). Aucune empreinte n'est récupérée par le réseau. |
| `vulnerabilities_fixed_60_days` | O | `main` est propre sur `de6e2a4` : voir l'exécution sécurité, pip-audit, Dependabot et le code scanning ci-dessus. Les correctifs listés sous `release_notes_vulns` ne sont dans aucune release, et les images signées v1.2.1 leur sont antérieures. La v1.3.0 est préparée pour les livrer : une version mineure, car `main` porte aussi des fonctionnalités depuis la v1.2.1. Vérifier ce que disent les détails officiels des correctifs non publiés, et la publier dans les 60 jours suivant chaque première divulgation publique. |
| `no_leaked_credentials` | E | gitleaks ne trouve aucune fuite dans l'arbre ni dans l'historique complet, en local comme en CI. Le secret scanning et la push protection de GitHub sont activés. Les alertes de secret scanning ne sont pas lisibles depuis cette session : consulter une fois Security › Secret scanning avant de candidater. |
| `static_analysis` | E | CodeQL `security-extended` couvre Actions, JavaScript/TypeScript et Python à chaque push, à chaque pull request et chaque semaine. Il a réussi sur `de6e2a4` et sur le commit de tag v1.2.1 `92ef4fe` ([exécution 46026363225](https://github.com/alebgl77/ai-factory/actions/runs/46026363225)). zizmor contrôle les workflows. |
| `static_analysis_fixed` | O | Aucune alerte CodeQL ou Trivy n'est ouverte sur `main`. Examiner les alertes fermées dans Security › Code scanning pour les vulnérabilités exploitables confirmées, moyennes ou supérieures, et leurs dates de correction. Une exclusion ou une exception amont ne prouve pas une correction. |
| `dynamic_analysis_fixed` | O | Le fuzzing réussit sur `de6e2a4` et `92ef4fe`, sans plantage ouvert. Indiquer si la correction des adresses de pairs de la 1.2.1 venait de l'analyse dynamique, avec sa sévérité et ses dates. |

## Réponses SHOULD et SUGGESTED

Une réponse SHOULD non satisfaite demande une justification ; les éléments SUGGESTED sont facultatifs pour passing. Ne pas les considérer implicitement comme obligatoires ou N/A.

| Niveau et identifiants exacts | Preuve ou action restante |
|---|---|
| SHOULD : `contribution_requirements`, `english`, `report_tracker`, `test_invocation` | Règles de contribution, documentation anglaise, issues et `python -m pytest` documentés. |
| SHOULD : `enhancement_responses` | Aucune demande d'amélioration n'a encore été déposée (0 issue au 2026-12-18). |
| SHOULD : `build_floss_tools` | Examiner la construction par défaut et l'outillage GPU optionnel ; distinguer outils et services externes. |
| SHOULD : `crypto_call`, `crypto_weaknesses`, `crypto_pfs` | Le code du projet appelle des bibliothèques standard (`hashlib`, `hmac`, `secrets`, Web Crypto) et n'implémente aucune primitive. Le responsable examine les échanges de clés TLS entre services. Aucun N/A global. |
| SHOULD : `vulnerabilities_critical_fixed` | Aucun signalement critique reçu. Les barrières d'images bloquent les résultats CRITICAL corrigeables. Le responsable confirme les dates au moment de candidater. |
| SUGGESTED : `floss_license_osi`, `repo_distributed`, `version_semver`, `version_tags` | MIT, Git et tags versionnés constituent des preuves. |
| SUGGESTED : `build_common_tools`, `test_continuous_integration`, `tests_documented_added` | Docker/setuptools, CI et politique de tests des contributions constituent des preuves. |
| SUGGESTED : `test_most`, `warnings_strict` | Aucun taux global de couverture des branches n'est établi. `warnings_strict` n'est pas revendiqué : la CI échoue au moindre résultat, mais Ruff applique un jeu de règles minimal et ESLint ses règles recommandées. |
| SUGGESTED : `static_analysis_common_vulnerabilities`, `static_analysis_often` | CodeQL utilise `security-extended` sur push/PR, avec une exécution hebdomadaire. |
| SUGGESTED : `dynamic_analysis` | Le fuzzing Atheris ([cibles et commandes](../../tests/fuzz/README.md), [workflow](../../.github/workflows/fuzzing.yml)) a réussi sur `de6e2a4` et sur le commit de tag v1.2.1 ([exécution 46026363292](https://github.com/alebgl77/ai-factory/actions/runs/46026363292)). |
| SUGGESTED : `dynamic_analysis_unsafe` | N/A possible pour le code Python/JavaScript/shell du projet ; confirmer l'absence de code produit dans un langage sans sûreté mémoire. |
| SUGGESTED : `dynamic_analysis_enable_assertions` | Tests pytest et navigateur avec assertions ; les cibles de fuzzing vérifient leurs invariants par des assertions. |

## Actualiser les preuves

Depuis la racine du dépôt, dans un clone complet : l'analyse `--git` refuse un worktree. La commande API change de répertoire. Voir la CI pour les prérequis navigateur, images et intégrations. Ces commandes sont reproductibles, sans déclarer que chaque contrôle a été exécuté pour ce dossier.

```sh
git log -5 --format='%h %ad %s' --date=short
python -m pip install --require-hashes -r api/requirements-dev.txt -r api/requirements-mcp.txt
(cd api && python -m pytest -q)
python -m pytest -q tests/deployment/test_release_image.py tests/deployment/test_release_registry.py
python scripts/check_licenses.py
scripts/scan_secrets.sh .
scripts/scan_secrets.sh . --git
```

Le contrôle des licences lit les distributions Python installées : le lancer après la ligne d'installation ci-dessus, qui inclut les dépendances d'exécution de l'API.

Pour le fuzzing instrumenté sous Linux/Python 3.12, suivre les commandes exactes d'installation et d'exécution du [guide de fuzzing](../../tests/fuzz/README.md) : chaque cible est limitée à 25 000 entrées ou 90 secondes, avec assertions, délai de cinq secondes par entrée et plafond de 1 Gio par processus. Conserver l'URL de l'exécution `Fuzzing (security boundaries)` du commit relu.

## Étapes du responsable avant candidature publique

1. Publier la v1.3.0, qui livre les correctifs listés sous `release_notes_vulns` et dont les notes de release nomment chaque CVE. Conserver son commit et les URL de ses exécutions CI, sécurité, CodeQL et fuzzing réussies, et lier la release signée.
2. Ajouter `Lint (Ruff, ShellCheck, ESLint)` aux checks requis du ruleset de `main`, et consigner sous `warnings` la première exécution réussie du job sur `main`.
3. Activer GitHub Discussions ou retirer son lien du sélecteur d'issues.
4. Résoudre chaque entrée O restante ou la déclarer honnêtement : dates de réponse, alertes fermées de code scanning et de secret scanning, périmètre cryptographique et connaissances personnelles. Garder confidentiel le contenu des signalements privés.
5. Ouvrir [New project](https://www.bestpractices.dev/en/projects/new), se connecter et autoriser explicitement la création de compte si nécessaire. Enregistrer `https://github.com/alebgl77/ai-factory` ; saisir uniquement des réponses vérifiées et preuves publiques. L'URL de candidature publique sera attribuée sur place ; aucune n'est attribuée dans ce dossier.
6. Relire la candidature publique, compléter chaque réponse requise et obtenir un vrai badge passing avant d'ajouter son identifiant/lien au dépôt. L'exécution Scorecard suivante recalcule alors `CII-Best-Practices` ; elle seule montre si son alerte se ferme.

Le seuil d'âge indépendant de Scorecard `Maintained` reste temporel : il se lève après le 2027-02-02, 90 jours après la création. `Branch-Protection` et `Code-Review` nécessitent une participation humaine indépendante réelle pour les exigences de revue restantes : approbations requises, revue des code owners et approbation du dernier push. Garder un seul mainteneur ne satisfait pas ces exigences de revue. Ce dossier ne change pas ces faits.
