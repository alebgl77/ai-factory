# Dossier de candidature OpenSSF Best Practices

[English](../OPENSSF_BEST_PRACTICES.md) · **Français**

La [v1.3.0](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0) a été publiée le 19 décembre 2026 à partir du commit [`7af7b7c`](https://github.com/alebgl77/ai-factory/commit/7af7b7c634e0e19dd76dc8b9fca4c5eec7caff53). Ce dossier couvre les fichiers publiés et ce commit. Aucun badge n’est revendiqué.

La [recherche de projets](https://www.bestpractices.dev/en/projects.json?url=https%3A%2F%2Fgithub.com%2Falebgl77%2Fai-factory) du 19 décembre 2026 n'a trouvé aucune candidature. Vérifier si une fiche existe avant toute inscription. Le 19 décembre 2026, Scorecard ne détectait aucune démarche pour le badge.

Les [critères officiels du niveau passing](https://www.bestpractices.dev/en/criteria/0) et leurs [conditions d'application](https://www.bestpractices.dev/en/criteria/0?details=true) ont été consultés le 19 décembre 2026. **E** indique une preuve dans le dépôt. **O** exige une vérification ou une attestation du responsable. Sur les 43 critères obligatoires, 29 sont documentés et 14 restent à vérifier par le responsable. Justifier chaque réponse N/A et vérifier que le critère l'autorise.

## Preuves sur `7af7b7c` au 19 décembre 2026

| Contrôle | Résultat |
|---|---|
| [CI](https://github.com/alebgl77/ai-factory/actions/runs/50523050035) | Les 14 tâches ont réussi, dont Kubernetes, la pile complète, le SSO et l'analyse du code. L'API compte 1 093 tests réussis et deux ignorés. Les 275 contrôles du tableau de bord ont réussi. |
| [Sécurité](https://github.com/alebgl77/ai-factory/actions/runs/50523050045) | Les dix tâches ont réussi. L’[analyse du dépôt](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454375) a exécuté 102 contrôles sur le déploiement de démonstration et 103 sur le déploiement privé de test. Aucune anomalie de gravité élevée ou critique. L’avis sur les registres (KSV-0125) reste visible. |
| [CodeQL](https://github.com/alebgl77/ai-factory/actions/runs/50523050019) | Les analyses Actions, JavaScript/TypeScript et Python avec `security-extended` ont réussi. |
| [Fuzzing](https://github.com/alebgl77/ai-factory/actions/runs/50523050091) | Chacune des deux cibles Atheris a traité 25 000 entrées sans plantage. |
| [OpenSSF Scorecard](https://github.com/alebgl77/ai-factory/actions/runs/50523050066/job/155892454666) | 7,6/10. Les quatre alertes ouvertes sont détaillées ci-dessous. |
| [Gitleaks](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892455050) | Aucune fuite détectée dans l'arbre de travail ni dans les 214 commits analysés. |
| [pip-audit](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454429) | Aucune vulnérabilité connue signalée dans les 11 fichiers de verrouillage des dépendances Python. |
| Réglages GitHub | Le signalement privé, l'analyse des secrets, la protection des envois et les mises à jour de sécurité Dependabot sont activés. |
| [Sécurité GitHub](https://github.com/alebgl77/ai-factory/security) (vue du responsable) | Aucune alerte de vulnérabilité Dependabot ouverte, aucun secret détecté par GitHub et aucune alerte CodeQL ou Trivy ouverte sur `main`. |
| [Archives des tickets publics](https://github.com/alebgl77/ai-factory/issues?q=is%3Aissue) | Aucun ticket déposé depuis la création du dépôt le 4 novembre 2026. |
| [Publication](https://github.com/alebgl77/ai-factory/actions/runs/50523817721) | Pour chacune des six images, le workflow a vérifié la signature, la provenance et les deux attestations SBOM. La [tâche de publication](https://github.com/alebgl77/ai-factory/actions/runs/50523817721/job/155895766326) a validé le [manifeste signé](https://github.com/alebgl77/ai-factory/releases/download/v1.3.0/SHA256SUMS) et ses 32 entrées. L’[archive de déploiement](https://github.com/alebgl77/ai-factory/releases/download/v1.3.0/ai-factory-deploy-v1.3.0.tar.gz) fixe les références de 27 services et inclut le paquet Helm 1.3.0. |

### Alertes Scorecard ouvertes

GitHub restreint l'accès au détail des alertes. Le [journal public](https://github.com/alebgl77/ai-factory/actions/runs/50523050066/job/155892454666) contient les mêmes constats.

| Alerte | Constat | Preuves à vérifier |
|---|---|---|
| [#1 Branch-Protection](https://github.com/alebgl77/ai-factory/security/code-scanning/1) | 4/10. La [règle de main](https://api.github.com/repos/alebgl77/ai-factory/rulesets/26648663) exige une pull request et autorise la fusion sans approbation. | Confirmer la disponibilité d'un relecteur indépendant habilité à écrire avant d'exiger une approbation, une revue par les responsables du code et l'approbation du dernier envoi. Vérifier ensuite les règles effectives. |
| [#3 Code-Review](https://github.com/alebgl77/ai-factory/security/code-scanning/3) | Scorecard n'a compté aucune approbation sur 19 changements. | Consigner les revues indépendantes sur GitHub avant fusion. Vérifier l'échantillon lors d'une analyse ultérieure. |
| [#4 Maintained](https://github.com/alebgl77/ai-factory/security/code-scanning/4) | Le dépôt a moins de 90 jours. | Il atteindra 90 jours le 2 février 2027 à 10 h 27 min 26 s UTC. Consulter l'évaluation de l'activité lors d'une analyse ultérieure. |
| [#5 CII-Best-Practices](https://github.com/alebgl77/ai-factory/security/code-scanning/5) | Scorecard n'a détecté aucune démarche pour le badge. | Effectuer les vérifications du responsable ci-dessous, puis contrôler la fiche publique et l'analyse suivante. |

### Contrôles de la v1.3.0

- [CODEOWNERS](../../.github/CODEOWNERS) oriente les contributions externes vers le responsable du dépôt. Une approbation indépendante exige toujours un autre relecteur habilité.
- Le [contrôle des règles de branche](https://github.com/alebgl77/ai-factory/actions/runs/50523050045/job/155892454567) lit les règles actives de `main` et vérifie les 22 contrôles requis et les identifiants de leurs applications GitHub. Il signale les régressions. Il ne peut ni modifier les paramètres, ni imposer de nouvelles approbations, ni examiner les dérogations.
- L’analyse des sources par Trivy peut ignorer le chart Helm brut. Le contrôle obligatoire du dépôt utilise également Helm pour produire les manifestes de démonstration et du profil privé de test, puis [vérifie les rapports Kubernetes](../../scripts/check_chart_scan.py). Des résultats manquants sur le déploiement ou des anomalies de gravité élevée ou critique font échouer ce contrôle. Les deux profils de test utilisent un espace de noms dédié et des identifiants utilisateur et groupe supérieurs à 10000. Le profil privé de test autorise des images locales. Avant tout déploiement réel, vérifier les registres autorisés et épingler les images par leur empreinte.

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
| `discussion` | E | Les [tickets publics](https://github.com/alebgl77/ai-factory/issues) permettent des échanges consultables par recherche et lien permanent. Le [sélecteur de tickets](../../.github/ISSUE_TEMPLATE/config.yml) oriente les signalements de sécurité vers un canal privé. |
| `maintained` | E | [Neuf commits](https://github.com/alebgl77/ai-factory/compare/de6e2a4...7af7b7c) ont rejoint `main` entre les deux relevés. Vérifier l’activité récente au moment de candidater. |
| `repo_public` | E | [Sources publiques](https://github.com/alebgl77/ai-factory). |
| `repo_track` | E | L'historique Git conserve auteurs, dates et différences. |
| `repo_interim` | E | L'[historique](https://github.com/alebgl77/ai-factory/commits/main/) et les pull requests conservent les changements entre releases. |
| `version_unique` | E | [CHANGELOG](../../CHANGELOG.md) et [workflow de release](../../.github/workflows/release.yml) utilisent des tags versionnés. |
| `release_notes` | E | Le [CHANGELOG](../../CHANGELOG.md) décrit les changements et prérequis de mise à jour ; le workflow de release l'utilise. |
| `release_notes_vulns` | O | Les [notes de la v1.3.0](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0) détaillent les correctifs OpenSSL (CVE-2026-107494, CVE-2026-124709), glibc (CVE-2026-136270) et BusyBox (CVE-2026-140044) et les images concernées. Ce critère exclut les dépendances. Vérifier si une vulnérabilité publique du code du projet a été corrigée. Si aucune ne s’applique, justifier la réponse N/A. |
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
| `warnings` | E | L'analyse a réussi sur `main` [dès son introduction dans `6a34410`](https://github.com/alebgl77/ai-factory/actions/runs/50317850469/job/155212555129) et [sur `7af7b7c`](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892454991). Elle utilise Ruff (`E4`, `E7`, `E9`, `F`), ShellCheck et ESLint `recommended` avec `--max-warnings 0`, y compris pour les scripts des pages HTML du tableau de bord. Le code tiers importé, le code généré et `integrations/` sont exclus. Actionlint contrôle séparément les étapes des workflows. |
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
| `delivery_unsigned` | E | Les téléchargements de build passent uniquement en HTTPS et sont vérifiés par une empreinte SHA-256 versionnée dans le dépôt ([outils Kubernetes](../../.github/scripts/install_kubernetes_tools.sh), [Syft](../../.github/scripts/install_syft.sh)). Les images de base sont épinglées par digest. Les installations Python utilisent `--require-hashes`. L'archive three.js est comparée à une empreinte SRI épinglée ([Dockerfile dashboard](../../dashboard/Dockerfile)). Le guide de déploiement vérifie la signature Sigstore du manifeste téléchargé avant d’utiliser ses empreintes. |
| `vulnerabilities_fixed_60_days` | O | Les quatre correctifs des images ont été publiés le 19 décembre 2026. La date de l’[analyse précédente](https://github.com/alebgl77/ai-factory/actions/runs/47020554867) renseigne sur la détection. Pour chaque vulnérabilité applicable de gravité moyenne ou supérieure, comparer la première divulgation publique à la première version corrigée. Vérifier si une vulnérabilité publique depuis plus de 60 jours reste sans correctif. |
| `no_leaked_credentials` | E | Gitleaks et GitHub n'ont détecté aucun secret le 19 décembre 2026. La protection des envois est activée. Revérifier avant la candidature. |
| `static_analysis` | E | CodeQL `security-extended` couvre Actions, JavaScript/TypeScript et Python lors des push sur `main`, des pull requests visant `main` et chaque semaine. Il a réussi sur `7af7b7c` et sur le commit de tag v1.2.1 `92ef4fe` ([exécution 46026363225](https://github.com/alebgl77/ai-factory/actions/runs/46026363225)). zizmor contrôle les workflows. |
| `static_analysis_fixed` | O | Aucune alerte CodeQL ou Trivy n'est ouverte sur `main`. Examiner les alertes fermées dans Security › Code scanning pour les vulnérabilités exploitables confirmées, moyennes ou supérieures, et leurs dates de correction. Une exclusion ou une exception amont ne prouve pas une correction. |
| `dynamic_analysis_fixed` | O | Le fuzzing réussit sur `7af7b7c` et `92ef4fe`, sans plantage ouvert. Indiquer si la correction des adresses de pairs de la 1.2.1 venait de l'analyse dynamique, avec sa sévérité et ses dates. |

## Réponses SHOULD et SUGGESTED

Une réponse SHOULD non satisfaite demande une justification ; les éléments SUGGESTED sont facultatifs pour passing. Ne pas les considérer implicitement comme obligatoires ou N/A.

| Niveau et identifiants exacts | Preuve ou action restante |
|---|---|
| SHOULD : `contribution_requirements`, `english`, `report_tracker`, `test_invocation` | Règles de contribution, documentation anglaise, issues et `python -m pytest` documentés. |
| SHOULD : `enhancement_responses` | Aucune demande d'amélioration n'a encore été déposée (0 issue au 2026-12-19). |
| SHOULD : `build_floss_tools` | Examiner la construction par défaut et l'outillage GPU optionnel ; distinguer outils et services externes. |
| SHOULD : `crypto_call`, `crypto_weaknesses`, `crypto_pfs` | Le code du projet appelle des bibliothèques standard (`hashlib`, `hmac`, `secrets`, Web Crypto) et n'implémente aucune primitive. Le responsable examine les échanges de clés TLS entre services. Aucun N/A global. |
| SHOULD : `vulnerabilities_critical_fixed` | Vérifier les signalements privés avec le responsable avant de répondre. Les barrières d'images bloquent les résultats CRITICAL corrigeables. Le responsable confirme les dates au moment de candidater. |
| SUGGESTED : `floss_license_osi`, `repo_distributed`, `version_semver`, `version_tags` | MIT, Git et tags versionnés constituent des preuves. |
| SUGGESTED : `build_common_tools`, `test_continuous_integration`, `tests_documented_added` | Docker/setuptools, CI et politique de tests des contributions constituent des preuves. |
| SUGGESTED : `test_most`, `warnings_strict` | Aucun taux global de couverture des branches n'est établi. `warnings_strict` n'est pas revendiqué : la CI échoue au moindre résultat, mais Ruff applique un jeu de règles minimal et ESLint ses règles recommandées. |
| SUGGESTED : `static_analysis_common_vulnerabilities`, `static_analysis_often` | CodeQL utilise `security-extended` pour les push et les pull requests visant `main`, avec une exécution hebdomadaire. |
| SUGGESTED : `dynamic_analysis` | Le fuzzing Atheris ([cibles et commandes](../../tests/fuzz/README.md), [workflow](../../.github/workflows/fuzzing.yml)) a réussi sur `7af7b7c` et sur le commit de tag v1.2.1 ([exécution 46026363292](https://github.com/alebgl77/ai-factory/actions/runs/46026363292)). |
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

1. Rechercher les versions et avis publics parus depuis la [v1.3.0](https://github.com/alebgl77/ai-factory/releases/tag/v1.3.0). Réexaminer les vulnérabilités concernées et les dates des correctifs.
2. Actualiser les preuves pour tout nouveau candidat. Sur `7af7b7c`, le [contrôle de configuration obligatoire](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155894109479) et le [lint](https://github.com/alebgl77/ai-factory/actions/runs/50523050035/job/155892454991) ont réussi.
3. Vérifier chaque entrée O restante, dont les dates de réponse, les alertes closes, le périmètre cryptographique et les connaissances personnelles. Garder les signalements privés confidentiels.
4. Vérifier si une candidature existe. Au besoin, enregistrer `https://github.com/alebgl77/ai-factory` via [New project](https://www.bestpractices.dev/en/projects/new) avec l'accord du responsable. Saisir uniquement des réponses vérifiées et des liens publics.
5. Relire la candidature publique et compléter chaque réponse requise. Ajouter le badge passing au dépôt uniquement après son attribution par OpenSSF.
