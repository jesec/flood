## ADDED Requirements

### Requirement: Optional IMDb scores

Flood SHALL display a numeric score for exact local matches.

#### Scenario: Rating exists

- **WHEN** a listed name has a valid rating
- **THEN** the IMDb column shows it and supports numeric sorting

#### Scenario: No rating

- **WHEN** the score is missing or invalid
- **THEN** the cell displays a dash and the torrent remains available
