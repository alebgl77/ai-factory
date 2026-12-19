# Quand l’ERP enregistre le brouillon puis cesse de répondre

[English](../ERP_BENCHMARK.md) · [Rejouer les cinq parcours dans l’usine 3D](https://alebgl77.github.io/ai-factory/?lang=fr&replay=erp) · [Essayer le scénario en 90 secondes](https://alebgl77.github.io/ai-factory/docs/validation-agent.html) · [Contrat du connecteur](ADAPTIVE_WORKBENCH.md#brancher-un-adaptateur-de-brouillons-erp)

Un responsable valide 1 289 €. Le prix passe à 1 299 € dans le CRM. L’ERP enregistre
un brouillon, puis sa réponse se perd. Déplacez le changement de prix avant ou après
l’écriture. Quel montant a été approuvé, lequel figure dans l’ERP et qui doit intervenir ?

## Reproduire le résultat

Depuis la racine du dépôt, dans un environnement virtuel Python 3.12 neuf, exécutez ces commandes.

```sh
python -m pip install --require-hashes -r api/requirements.txt
python scripts/benchmark_erp.py
python scripts/build_erp_replay.py --json
python scripts/build_erp_replay.py --check
```

Le [test des trois premiers parcours](../../scripts/benchmark_erp.py) exécute le SDK Workbench du dépôt en mode
`protected_demo` avec [l’ERP d’exemple](../../examples/adaptive_workbench.py). Il utilise
une horloge fixe, des données fictives et des bases SQLite temporaires distinctes.
Après installation, il fonctionne hors ligne, sans compte ni service à démarrer.
Il affiche le résultat en JSON et renvoie un code de sortie non nul en cas d’échec.

Le [générateur de rejeu](../../scripts/build_erp_replay.py) reprend ces trois parcours et
ajoute deux corrections tardives. L’option `--json` affiche les cinq traces et `--check`
compare une nouvelle exécution aux [données du navigateur](../../dashboard/assets/erp-replay-data.js).
Ces deux commandes préservent le fichier. Lancez le générateur sans option pour le mettre
à jour après avoir vérifié une modification.

## Nombre de brouillons observés

Chaque essai commence avec une base vide. L’ERP enregistre le même brouillon de 1 299 €
avant la perte de la réponse. Le dernier rejeu conserve la référence utilisée pour la reprise.

| Stratégie | Après la panne | Après la reprise | Après le rejeu |
|---|---:|---:|---:|
| Workbench rapproche la révision approuvée avec l’ERP | 1 | 1 | 1 |
| Appel direct, même référence | 1 | 1 | 1 |
| Appel direct, nouvelle référence | 1 | 2 | 2 |

Les deux appels directs isolent l’effet de la référence. L’ERP d’exemple impose son unicité.
Avec une nouvelle référence, il crée un second brouillon. Le test compte les brouillons
enregistrés et vérifie leur contenu, quel que soit le nombre de tentatives d’écriture.

## Contrôles supplémentaires de Workbench

1. Le responsable approuve 1 289 €. L’exécution est différée. Le passage à 1 299 € dans le CRM annule l’exécution prévue. L’ancienne approbation est refusée avec `stale_proposal`. La reprise renvoie `no_pending_execution` et l’ERP reste vide.
2. Le responsable approuve la révision 2. Après la panne simulée, le SDK rouvre les deux bases, retrouve l’exécution en attente et vérifie le brouillon grâce à la référence initiale.
3. Le rejeu renvoie le même reçu. Son identifiant et son état concordent avec la relecture dans l’ERP. L’historique rattache chaque décision à sa révision, à l’empreinte de la proposition, à son auteur et à son motif.

Dans le JSON, comparez `workbench`, `same_key_control` et `fresh_key_control`. Les montants
sont en centimes d’euro. Les [tests de régression](../../api/tests/test_erp_benchmark.py)
injectent aussi des anomalies, dont un reçu modifié, un doublon et une empreinte incorrecte.

## Et si le prix change après l’écriture dans l’ERP ?

Dans les deux essais supplémentaires, l’ERP enregistre le brouillon approuvé à 1 289 €.
Une fonction de rappel injecte la correction à 1 299 € entre l’écriture et la perte de
la réponse. Le test rouvre les deux bases, inspecte la file de reprise, tente de reprendre
l’opération et relit le brouillon directement dans l’ERP. Dans les deux cas, le nouveau
prix reste sans approbation.

| Arrivée de la correction | Après redémarrage | Après la tentative de reprise | Relecture ERP |
|---|---|---|---|
| Soumission directe avec `submit()` | Exécution initiale en attente | Reçu initial retrouvé, file vide | 1 × 1 289 € |
| Synchronisation avec `sync_opportunities()` | Rapprochement requis | Blocage maintenu, reprise automatique refusée | 1 × 1 289 € |

En soumission directe, l’application qui reçoit `409 reconciliation_required` doit
assurer le suivi de la correction refusée. Une file de reprise vide ne garantit pas
que quelqu’un ait traité l’écart de prix. Avec la synchronisation, Workbench garde
le blocage visible. Dans les deux cas, vérifiez le brouillon existant avant d’agir.

## Vérifier un rejeu

Le navigateur lit les résultats fictifs hors ligne. Il ne peut ni modifier un
brouillon ni donner une approbation. La valeur `null` indique que le parcours ne
teste pas cette propriété. Par exemple, les deux appels directs à l’adaptateur
isolent l’effet de la référence sans contrôler les approbations.

L’empreinte SHA-256 porte sur l’objet JSON compact en UTF-8, après suppression du
champ racine `sha256` et tri récursif des clés. Elle permet de comparer deux copies
sans authentifier leur auteur. Pour reproduire les résultats, lancez `--check`
sur la même révision du code. Les [tests du rejeu](../../api/tests/test_erp_replay.py)
couvrent aussi les données périmées, la disparition d’un blocage et une erreur de
révision dans la décision.

La fonction de rappel reproduit un ordre précis des événements dans un seul processus.
Avant de brancher un ERP réel, testez les pannes, les relances concurrentes, l’unicité
côté cible et la persistance des données relues. Le score du quiz reflète uniquement
les choix du visiteur.
