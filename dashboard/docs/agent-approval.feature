# language: en
# SPDX-License-Identifier: MIT
Feature: Create one ERP draft for the approved revision

  Scenario: The amount changes before the worker claims the write
    Given an approved order for 1289 EUR awaiting execution
    When the CRM changes the amount to 1299 EUR before the worker claims the write
    Then the new revision awaits human review
    And the first revision has no queued write
    And the ERP has 0 drafts for this order

  Scenario: The response is lost after the ERP saves the draft
    Given an approved order for 1299 EUR
    And an ERP that enforces unique draft references
    When the ERP saves the draft but the response is lost
    And the service restarts and resumes the same operation with the same reference
    Then the operation is marked as executed
    And the ERP has exactly 1 draft for 1299 EUR under that reference

  Scenario: A second recovery returns the same result
    Given a reconciled operation with an ERP draft for 1299 EUR
    When the service reconciles the same operation again
    Then the receipt matches the previous receipt
    And no execution is pending for that order
    And the ERP has exactly 1 draft for 1299 EUR under that reference
