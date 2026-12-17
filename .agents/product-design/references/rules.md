# Rules

Accepted, checkable rules that apply across surfaces. Each one comes from an accepted decision record. Surface-specific rules live in that surface's file.

Format, one block per rule:

    ## rule/{stable-id}
    Scope:
    Rule:
    Why:
    Exceptions:
    Source:
    Bad:
    Good:

IDs are lowercase, hyphenated and permanent. If a rule overrides a core rule of the skill, name it in `Source` (for example `overrides core/stable-loading-label`).

<!-- Add rules below this line. -->
