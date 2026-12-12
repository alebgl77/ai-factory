# Quand l’ERP enregistre le brouillon puis cesse de répondre

[English](../ERP_BENCHMARK.md) · [Essayer le scénario en 90 secondes](https://alebgl77.github.io/ai-factory/docs/validation-agent.html) · [Contrat du connecteur](ADAPTIVE_WORKBENCH.md#brancher-un-adaptateur-de-brouillons-erp)

Un agent demande la création d’un brouillon de commande. Le montant dans le CRM change après
l’approbation. Une fois le nouveau montant validé, l’ERP enregistre le brouillon, mais sa
réponse se perd. Que reste-t-il après un redémarrage ?

## Reproduire le résultat

Depuis la racine du dépôt, dans un environnement virtuel Python 3.12 neuf, exécutez ces commandes.

```sh
python -m pip install --require-hashes -r api/requirements.txt
python scripts/benchmark_erp.py
```

Le [script](../../scripts/benchmark_erp.py) exécute le SDK Workbench du dépôt en mode
`protected_demo` avec [l’ERP d’exemple](../../examples/adaptive_workbench.py). Il utilise
une horloge fixe, des données fictives et des bases SQLite temporaires distinctes.
Après installation, il fonctionne hors ligne, sans compte ni service à démarrer.
Il affiche le résultat en JSON et renvoie un code de sortie non nul en cas d’échec.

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

Cet exemple déterministe couvre une séquence de panne. Avant de brancher un ERP réel,
vérifiez l’unicité côté cible, la persistance des données relues et les relances concurrentes
sur ce système. L’exercice dans le navigateur est une simulation. Son score est indépendant du script.
