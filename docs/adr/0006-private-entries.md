# Private entries alongside the shared Catalog

A Member may add a Programme or Scholarship as a Private entry that only they can see, for options they'd rather not show the circle or that matter to nobody else. Everything else about the Catalog stays shared (ADR 0001). Private entries are held to the standard of discretion, not just tidiness: nothing about one reaches another Member by any path. That rules out the board, search, duplicate suggestions, the link picker and the Requirement pool, and the Admin can't see them either. Visibility is enforced in core, and someone else's Private entry answers "not found", exactly like one that doesn't exist.

Private entries sit in the Catalog boards beside Catalog entries with a "Private" tag, rather than on a separate tab, so one search and one Deadline-sorted list still cover everything a Member might apply to. They live in the existing Programme and Scholarship tables marked as private, rather than in tables of their own, so Deadlines, Requirements, Applications, Checklists and links work unchanged.

## Considered Options

- A separate Private tab: a clearer split, but browsing and search would be in two places, and duplicate suggestions would miss half of what a Member has.
- Letting a Catalog entry be made private: once others can see an entry they may have Applications to it or have edited it, so taking it away would break their tracking. Sharing is one-way, from Private entry to Catalog entry.

## Consequences

- Every read of Programmes, Scholarships and their Requirements must filter by the asking Member. A missed filter is a leak, so tests should cover each read path.
- Only the adder can see, and so edit, a Private entry. Deleting one follows the Catalog rule: refused while an Application (necessarily their own) references it.
- A Member's Requirement pool includes their own Private entries' Requirements. Nobody else's does.
- Sharing to the Catalog asks for confirmation and shows duplicate suggestions, but it never merges. The sharer stays the adder.
- A removed Member's Private entries stay, unseen by anyone, like their Applications.
