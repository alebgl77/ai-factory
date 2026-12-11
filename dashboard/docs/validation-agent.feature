# language: fr
# SPDX-License-Identifier: MIT
Fonctionnalité: Créer un unique brouillon ERP pour la version approuvée

  Scénario: Le montant change avant le début de l’écriture
    Soit une commande de 1289 EUR approuvée et encore en attente d’exécution
    Quand le CRM porte le montant à 1299 EUR avant la prise en charge
    Alors la nouvelle version attend une validation humaine
    Et aucune écriture ne reste en file pour la première version
    Et l’ERP contient 0 brouillon pour cette commande

  Scénario: La réponse se perd après la création du brouillon
    Soit une commande de 1299 EUR approuvée
    Et un ERP qui garantit l’unicité de la référence du brouillon
    Quand l’ERP enregistre le brouillon mais que la réponse se perd
    Et que le service redémarre et reprend la même opération avec la même référence
    Alors l’opération est marquée comme exécutée
    Et l’ERP contient exactement 1 brouillon de 1299 EUR pour cette référence

  Scénario: Une seconde reprise retrouve le même résultat
    Soit une opération réconciliée avec un brouillon ERP de 1299 EUR
    Quand le service tente une nouvelle réconciliation de cette opération
    Alors le reçu est identique au précédent
    Et il ne reste aucune exécution en attente pour cette commande
    Et l’ERP contient exactement 1 brouillon de 1299 EUR pour cette référence
